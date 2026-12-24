import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  CarFilterControls,
  CarSortSelect,
} from "@/components/site/car-rental/car-filter-controls";
import { CarResultsList } from "@/components/site/car-rental/car-results-list";
import { CarSearchBar } from "@/components/site/car-rental/car-search-bar";
import {
  carFacets,
  getCarCities,
  listCars,
  type CarDriverOption,
  type CarSort,
} from "@/lib/cars";
import { formatUsd } from "@/lib/format";

export const metadata: Metadata = {
  title: "Car Rental — With or Without Driver",
  description:
    "Self-drive or with a professional driver — transparent daily rates and instant confirmation.",
};

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function first(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function CarRentalPage(props: Props) {
  return (
    <div className="bg-ivory-50 pb-16 font-sans text-navy-900 sm:pb-0">
      <Suspense fallback={<ResultsSkeleton />}>
        <Results {...props} />
      </Suspense>
    </div>
  );
}

function chipHref(
  current: URLSearchParams,
  key: string,
  value: string | null,
): string {
  const query = new URLSearchParams(current);
  if (value === null) query.delete(key);
  else query.set(key, value);
  // A new destination invalidates the sub-area selection; chip changes
  // restart the scroll-down list from chunk 1.
  if (key === "city") query.delete("area");
  query.delete("page");
  return `/car-rental?${query.toString()}`;
}

/** "All" chip: clears the chip dimension (and any stranded sub-area). */
function chipHrefAll(current: URLSearchParams, key: string): string {
  return chipHref(current, key, null);
}

async function Results({ searchParams }: Props) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    const single = first(value);
    if (single) params.set(key, single);
  }

  const driverParam = params.get("driver");
  const filters = {
    city: params.get("city") ?? undefined,
    area: params.get("area") ?? undefined,
    driver:
      driverParam === "self"
        ? ("SELF_DRIVE" as CarDriverOption)
        : driverParam === "with"
          ? ("WITH_DRIVER" as CarDriverOption)
          : undefined,
    vehicleClass: params.get("cls") ?? undefined,
    transmission:
      params.get("trx") === "AUTOMATIC" || params.get("trx") === "MANUAL"
        ? (params.get("trx") as "AUTOMATIC" | "MANUAL")
        : undefined,
    seats:
      params.get("seats") === "5" ||
      params.get("seats") === "6-7" ||
      params.get("seats") === "8"
        ? (params.get("seats") as "5" | "6-7" | "8")
        : undefined,
    maxPriceUsd: Number(params.get("max")) || undefined,
    sort: (params.get("sort") as CarSort) || "recommended",
  };

  const pageParam = Number(params.get("page"));
  const initialPage = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const cardQuery = params.toString();

  const [cars, facets, cities] = await Promise.all([
    listCars(filters),
    carFacets(filters.driver, filters.city),
    getCarCities(),
  ]);

  const activeCity = params.get("city");
  const activeArea = params.get("area");
  const activeClass = params.get("cls");

  // Chip row: sub-areas inside the selected city, or the destinations
  // themselves while browsing unscoped (reference design).
  const areaChips = activeCity
    ? facets.areas.map((item) => ({ key: "area", name: item.name }))
    : cities.map((item) => ({ key: "city", name: item.city }));

  return (
    <main className="mx-auto max-w-[1232px] px-4 py-8 lg:px-7">
      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href="/" className="hover:text-blue-600">
          Home
        </Link>{" "}
        › <span className="font-semibold text-navy-900">Car Rental</span>
      </nav>

      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">
        Car Rental
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Self-drive or with a professional driver — transparent daily rates and
        instant confirmation.
      </p>

      <div className="mt-6">
        <CarSearchBar
          cities={cities.map((city) => city.city)}
          initial={{
            city: activeCity ?? undefined,
            driver: params.get("driver") === "self" ? "self" : "with",
            from: params.get("from") ?? undefined,
            to: params.get("to") ?? undefined,
            ft: params.get("ft") ?? undefined,
            rt: params.get("rt") ?? undefined,
          }}
        />
      </div>

      {/* Area chips: sub-areas of the selected city, else destinations */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500">📍 Area :</span>
        <Link
          href={chipHrefAll(params, activeCity ? "area" : "city")}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
            (activeCity ? activeArea : activeCity) === null
              ? "border-orange-400 bg-orange-50 text-orange-600"
              : "border-ivory-300 bg-white text-navy-900/70 hover:border-blue-300"
          }`}
        >
          All
        </Link>
        {areaChips.map((chip) => {
          const active =
            chip.key === "area" ? activeArea === chip.name : activeCity === chip.name;
          return (
            <Link
              key={`${chip.key}-${chip.name}`}
              href={chipHref(params, chip.key, chip.name)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-orange-400 bg-orange-50 text-orange-600"
                  : "border-ivory-300 bg-white text-navy-900/70 hover:border-blue-300"
              }`}
            >
              {chip.name}
            </Link>
          );
        })}
      </div>

      {/* Vehicle class chips with from-price + unit count */}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href={chipHref(params, "cls", null)}
          className={`rounded-xl border px-4 py-2.5 text-sm transition ${
            !activeClass
              ? "border-orange-400 bg-white font-semibold text-navy-900 ring-1 ring-orange-200"
              : "border-ivory-300 bg-white text-navy-900/80 hover:border-blue-300"
          }`}
        >
          All
          <span className="block text-xs font-normal text-slate-500">
            {cars.length} units
          </span>
        </Link>
        {facets.classes.map((item) => (
          <Link
            key={item.name}
            href={chipHref(params, "cls", item.name)}
            className={`rounded-xl border px-4 py-2.5 text-sm transition ${
              activeClass === item.name
                ? "border-orange-400 bg-white font-semibold text-navy-900 ring-1 ring-orange-200"
                : "border-ivory-300 bg-white text-navy-900/80 hover:border-blue-300"
            }`}
          >
            {item.name}
            <span className="block text-xs font-normal text-slate-500">
              from {formatUsd(item.fromPriceUsd)}
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <CarFilterControls
          key={`filters-${cardQuery}`}
          maxPriceUsd={facets.maxPriceUsd}
        />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-navy-900">
              {cars.length} cars available
            </p>
            <CarSortSelect key={`sort-${cardQuery}`} />
          </div>

          {cars.length === 0 ? (
            <p className="form-panel mt-4 text-sm text-slate-600">
              No cars match these filters yet — try widening the area, dates or
              price range.
            </p>
          ) : (
            <CarResultsList
              key={cardQuery}
              cars={cars}
              initialPage={initialPage}
              cardQuery={cardQuery}
            />
          )}
        </div>
      </div>
    </main>
  );
}

function ResultsSkeleton() {
  return (
    <main className="mx-auto max-w-[1232px] animate-pulse px-4 py-8 lg:px-7">
      <div className="h-9 w-56 rounded bg-zinc-200" />
      <div className="mt-6 h-28 rounded-2xl bg-zinc-200" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <div className="h-72 rounded-2xl bg-zinc-200" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <div className="h-80 rounded-2xl bg-zinc-200" />
          <div className="h-80 rounded-2xl bg-zinc-200" />
          <div className="h-80 rounded-2xl bg-zinc-200" />
        </div>
      </div>
    </main>
  );
}
