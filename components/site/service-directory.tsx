"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

import { InfiniteScroll } from "@/components/site/infinite-scroll";
import { formatUsd } from "@/lib/format";
import { PER_PAGE } from "@/lib/pagination";

export interface DirectoryProduct {
  id: string;
  slug: string;
  name: string;
  badge: string | null;
  shortDescription: string;
  serviceType: string | null;
  country: string;
  locationLabel: string;
  priceAdultUsd: number;
  images: { url: string; alt: string | null }[];
  airport: { code: string; city: string; name: string } | null;
}

export interface DirectoryInitial {
  q: string;
  airport: string;
  date: string;
  adults: number;
  children: number;
  infants: number;
  page: number;
}

const TYPE_LABELS: Record<string, string> = {
  FAST_TRACK: "Fast Track",
  MEET_GREET: "Meet & Greet",
  LOUNGE: "Lounge",
  EVOA: "VISA (VOA)",
  BUNDLE: "Fast Track + Lounge",
  TRANSFER: "Transfer",
};

function typeLabel(product: DirectoryProduct): string {
  return TYPE_LABELS[product.serviceType ?? ""] ?? "Airport Service";
}

function direction(product: DirectoryProduct): "Arrival" | "Departure" {
  return /arrival/i.test(product.slug + product.name) ? "Arrival" : "Departure";
}

/**
 * tondest-style airport service directory: text search, SERVICE TYPE and
 * AIRPORT facet lists with counts, price sorting and a card grid. Filter
 * state lives client-side; the trip selection (date & passengers) from the
 * home search is carried through to every product link.
 */
export function ServiceDirectory({
  products,
  initial,
}: {
  products: DirectoryProduct[];
  initial: DirectoryInitial;
}) {
  const [query, setQuery] = useState(initial.q);
  const [type, setType] = useState("All");
  const [airport, setAirport] = useState(initial.airport || "All");
  const [sort, setSort] = useState<"low" | "high">("low");
  // Mobile-only: facets sit behind a "Filters" toggle so results come first
  // on narrow screens; the aside is always visible from `lg` up.
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Scroll-down pagination: how many rows are rendered so far. `?page=N`
  // deep links seed N chunks so shared URLs show the same list depth.
  const [shown, setShown] = useState(initial.page * PER_PAGE);

  const searched = useMemo(() => {
    const terms = query
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
    return products.filter((product) => {
      if (!terms.length) return true;
      const haystack = [
        product.name,
        product.shortDescription,
        product.country,
        product.locationLabel,
        product.airport?.code ?? "",
        product.airport?.city ?? "",
        product.airport?.name ?? "",
        typeLabel(product),
      ]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [products, query]);

  const typeFacet = useMemo(
    () =>
      searched.filter(
        (product) =>
          airport === "All" || product.airport?.code === airport,
      ),
    [searched, airport],
  );
  const airportFacet = useMemo(
    () =>
      searched.filter((product) => type === "All" || typeLabel(product) === type),
    [searched, type],
  );

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of typeFacet) {
      const label = typeLabel(product);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return counts;
  }, [typeFacet]);

  const airportCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of airportFacet) {
      const code = product.airport?.code ?? "—";
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    return counts;
  }, [airportFacet]);

  const visible = useMemo(() => {
    const rows = typeFacet.filter(
      (product) => type === "All" || typeLabel(product) === type,
    );
    return rows.sort((a, b) =>
      sort === "low"
        ? a.priceAdultUsd - b.priceAdultUsd
        : b.priceAdultUsd - a.priceAdultUsd,
    );
  }, [typeFacet, type, sort]);

  const shownCount = Math.min(shown, visible.length);
  const hasMore = shownCount < visible.length;
  const paged = useMemo(
    () => visible.slice(0, shownCount),
    [visible, shownCount],
  );

  /**
   * Mirror scroll progress into the URL (`?page=` = chunks revealed) so
   * deep links stay shareable. Only ever called from event handlers /
   * observer callbacks (window access + history write) — never during
   * render.
   */
  const syncUrl = (count: number) => {
    const url = new URL(window.location.href);
    const chunk = Math.ceil(count / PER_PAGE);
    if (chunk > 1) url.searchParams.set("page", String(chunk));
    else url.searchParams.delete("page");
    window.history.replaceState(null, "", url);
  };

  /** Append the next chunk (IntersectionObserver callback). */
  const loadMore = () => {
    const next = Math.min(shown + PER_PAGE, visible.length);
    if (next <= shown) return;
    setShown(next);
    syncUrl(next);
  };

  /** Filter/sort/search changes start over at the first chunk. */
  const resetToFirstChunk = () => {
    setShown(PER_PAGE);
    syncUrl(PER_PAGE);
  };

  const activeFilterCount =
    (type !== "All" ? 1 : 0) + (airport !== "All" ? 1 : 0);

  /** Selecting a facet applies it and collapses the mobile panel. */
  const applyType = (label: string) => {
    setType(label);
    resetToFirstChunk();
    setFiltersOpen(false);
  };
  const applyAirport = (code: string) => {
    setAirport(code);
    resetToFirstChunk();
    setFiltersOpen(false);
  };

  const tripParams = useMemo(() => {
    const params = new URLSearchParams();
    if (initial.date) params.set("date", initial.date);
    params.set("adults", String(initial.adults));
    params.set("children", String(initial.children));
    params.set("infants", String(initial.infants));
    const text = params.toString();
    return text ? `?${text}` : "";
  }, [initial]);

  const airports = useMemo(
    () =>
      Array.from(
        new Map(
          products
            .filter((product) => product.airport)
            .map((product) => [
              product.airport!.code,
              product.airport as NonNullable<DirectoryProduct["airport"]>,
            ]),
        ).values(),
      ).sort((a, b) => a.code.localeCompare(b.code)),
    [products],
  );
  const types = useMemo(
    () => Array.from(new Set(products.map(typeLabel))).sort(),
    [products],
  );

  return (
    <div>
      <nav className="text-xs text-slate-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-blue-600">
          Home
        </Link>
        <span className="px-1">›</span>
        <span className="font-semibold text-navy-900">Airport Service</span>
      </nav>

      <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
        Airport Service
      </h1>
      <p className="mt-2 text-sm text-slate-600 sm:text-base">
        Fast Track, Meet &amp; Greet, Lounge &amp; airport VIP — faster
        immigration &amp; baggage.
      </p>

      <label className="mt-6 block max-w-md">
        <span className="sr-only">Search services</span>
        <span className="relative block">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden
          >
            <circle cx="10.5" cy="10.5" r="7.5" />
            <path d="m16 16 6 6" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              resetToFirstChunk();
            }}
            placeholder="Search service, airport, city…"
            className="field pl-10"
          />
        </span>
      </label>

      <div className="mt-4 flex items-center gap-4 lg:hidden">
        <button
          type="button"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          aria-controls="directory-filters"
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-ivory-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-blue-300"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          Filters
          {activeFilterCount > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={`transition ${filtersOpen ? "rotate-180" : ""}`}
            aria-hidden
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setType("All");
              setAirport("All");
              resetToFirstChunk();
            }}
            className="cursor-pointer text-sm font-semibold text-blue-600"
          >
            Clear
          </button>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[248px_1fr]">
        <aside
          id="directory-filters"
          className={`space-y-5 ${filtersOpen ? "block" : "hidden"} lg:block`}
        >
          <FacetCard title="Service Type">
            <FacetButton
              label="All"
              count={typeFacet.length}
              active={type === "All"}
              onClick={() => applyType("All")}
            />
            {types.map((label) => (
              <FacetButton
                key={label}
                label={label}
                count={typeCounts.get(label) ?? 0}
                active={type === label}
                onClick={() => applyType(label)}
              />
            ))}
          </FacetCard>

          <FacetCard title="Airport">
            <FacetButton
              label="All airports"
              count={airportFacet.length}
              active={airport === "All"}
              onClick={() => applyAirport("All")}
            />
            {airports.map((option) => (
              <FacetButton
                key={option.code}
                label={`${option.code} · ${option.city}`}
                count={airportCounts.get(option.code) ?? 0}
                active={airport === option.code}
                onClick={() => applyAirport(option.code)}
              />
            ))}
          </FacetCard>
        </aside>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-navy-900">
                {visible.length}
              </span>{" "}
              services available
            </p>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <span className="sr-only">Sort services</span>
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value === "high" ? "high" : "low");
                  resetToFirstChunk();
                }}
                className="field h-10 w-40 py-0"
              >
                <option value="low">Lowest price</option>
                <option value="high">Highest price</option>
              </select>
            </label>
          </div>

          {visible.length === 0 ? (
            <p className="mt-10 rounded-2xl border border-ivory-200 bg-white p-8 text-center text-sm text-slate-500">
              No services match your search.
            </p>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {paged.map((product) => (
                <DirectoryCard
                  key={product.id}
                  product={product}
                  href={`/airport/${product.slug}${tripParams}`}
                />
              ))}
            </div>
          )}

          <InfiniteScroll
            hasMore={hasMore}
            shownCount={shownCount}
            onLoadMore={loadMore}
            total={visible.length}
            unitLabel="services"
          />
        </div>
      </div>
    </div>
  );
}

function FacetCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-ivory-200 bg-white p-3">
      <h2 className="px-2 pb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
        {title}
      </h2>
      <div className="space-y-1">{children}</div>
    </section>
  );
}

function FacetButton({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition ${
        active
          ? "bg-blue-50 font-semibold text-blue-700"
          : "text-navy-900/70 hover:bg-ivory-50 hover:text-navy-900"
      }`}
    >
      <span className="truncate">{label}</span>
      <span className="text-xs text-slate-400">{count}</span>
    </button>
  );
}

function DirectoryCard({
  product,
  href,
}: {
  product: DirectoryProduct;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-2xl border border-ivory-200 bg-white transition hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-[0_8px_24px_#071b3314]"
    >
      <div className="relative h-44 w-full overflow-hidden bg-gradient-to-br from-ivory-100 to-ivory-200">
        {product.images[0] ? (
          <Image
            src={product.images[0].url}
            alt={product.images[0].alt ?? product.name}
            fill
            unoptimized
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sky-400">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-12 w-12">
              <path d="M21.5 15.5v-2l-8.5-5V3a1.5 1.5 0 0 0-3 0v5.5l-8.5 5v2l8.5-2.5v5.5L7.5 20v1.5l4-1 4 1V20l-2.5-1.5V13l8.5 2.5Z" />
            </svg>
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-blue-600/95 px-3 py-1 text-[11px] font-semibold text-white">
          {typeLabel(product)}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display leading-snug font-semibold text-navy-900 group-hover:text-blue-700">
          {product.name}
        </h3>
        {product.airport && (
          <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-blue-600">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="mt-0.5 shrink-0"
              aria-hidden
            >
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.75" />
            </svg>
            {product.airport.code} · {product.airport.name}
          </p>
        )}
        <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
          >
            <path d="M2 16l20-5-6 8-3-4-5 3z" strokeLinejoin="round" />
          </svg>
          {direction(product)}
          <span className="text-slate-300">|</span>
          {product.country}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-ivory-200 pt-3">
          <p>
            <span className="text-lg font-bold text-navy-900">
              {formatUsd(product.priceAdultUsd)}
            </span>
            <span className="ml-1 text-xs text-slate-500">/ pax</span>
          </p>
          <span className="rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition group-hover:bg-blue-700">
            Detail ›
          </span>
        </div>
      </div>
    </Link>
  );
}
