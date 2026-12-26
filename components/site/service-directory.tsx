"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronDownIcon, PlaneIcon, SearchIcon, SlidersHorizontalIcon } from "lucide-react";

import { InfiniteScroll } from "@/components/site/infinite-scroll";
import { ProductCard } from "@/components/site/product-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { SearchableSelect } from "@/components/searchable-select";
import { PER_PAGE } from "@/lib/pagination";
import { cn } from "@/lib/utils";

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
  type: string;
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

/**
 * tondest-style airport service directory: text search, SERVICE TYPE and
 * AIRPORT facet lists with counts, price sorting and a card grid (house
 * ProductCard idiom). Filter state lives client-side; the trip selection
 * (date & passengers) from the home search is carried through to every
 * product link.
 */
export function ServiceDirectory({
  products,
  initial,
}: {
  products: DirectoryProduct[];
  initial: DirectoryInitial;
}) {
  const [query, setQuery] = useState(initial.q);
  const [type, setType] = useState(TYPE_LABELS[initial.type] ?? "All");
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
        product.name, product.badge ?? "",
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
      <nav className="text-xs text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
          Home
        </Link>
        <span className="px-1.5" aria-hidden>
          /
        </span>
        <span className="font-medium text-foreground">Airport Service</span>
      </nav>

      <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
        Airport Service
      </h1>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">
        Fast Track, Meet &amp; Greet, Lounge &amp; airport VIP — faster
        immigration &amp; baggage.
      </p>

      <label className="relative mt-6 block max-w-md">
        <span className="sr-only">Search services</span>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            resetToFirstChunk();
          }}
          placeholder="Search service, airport, city…"
          className="h-9 w-full rounded-lg border border-input bg-transparent py-1 pr-2.5 pl-9 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
        />
      </label>

      <div className="mt-4 flex items-center gap-2 lg:hidden">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          aria-controls="directory-filters"
          className="gap-2 rounded-full"
        >
          <SlidersHorizontalIcon />
          Filters
          {activeFilterCount > 0 && (
            <Badge className="h-4 rounded-full px-1 text-[10px]">
              {activeFilterCount}
            </Badge>
          )}
          <ChevronDownIcon
            className={cn("transition", filtersOpen && "rotate-180")}
          />
        </Button>
        {activeFilterCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              setType("All");
              setAirport("All");
              resetToFirstChunk();
            }}
          >
            Clear
          </Button>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[248px_1fr]">
        <aside
          id="directory-filters"
          className={cn("space-y-4", filtersOpen ? "block" : "hidden", "lg:block")}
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
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">
                {visible.length}
              </span>{" "}
              services available
            </p>
            <SearchableSelect
              ariaLabel="Sort services"
              value={sort}
              onChange={(next) => {
                setSort(next === "high" ? "high" : "low");
                resetToFirstChunk();
              }}
              options={[
                { value: "low", label: "Lowest price" },
                { value: "high", label: "Highest price" },
              ]}
              className="w-40"
            />
          </div>

          {visible.length === 0 ? (
            <Empty className="mt-10 border py-10">
              <EmptyMedia variant="icon">
                <PlaneIcon />
              </EmptyMedia>
              <EmptyTitle>No services match your search</EmptyTitle>
              <EmptyDescription>
                Try a different keyword, or clear the filters to see everything.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {paged.map((product) => (
                <ProductCard
                  key={product.id}
                  product={{
                    slug: product.slug,
                    name: product.name,
                    // Surface the service type chip when the product has no
                    // explicit badge (the old directory card always showed it).
                    badge: product.badge ?? typeLabel(product),
                    shortDescription: product.shortDescription,
                    country: product.country,
                    locationLabel: product.locationLabel,
                    airportCode: product.airport?.code ?? null,
                    airportCity: product.airport?.city ?? null,
                    priceFromUsd: product.priceAdultUsd,
                    imageUrl: product.images[0]?.url ?? null,
                  }}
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
    <Card className="gap-0 p-3">
      <h2 className="px-2 pb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
        {title}
      </h2>
      <div className="space-y-0.5">{children}</div>
    </Card>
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
      className={cn(
        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
        active
          ? "bg-secondary font-semibold text-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <span className="truncate">{label}</span>
      <span className="text-xs text-muted-foreground/70">{count}</span>
    </button>
  );
}
