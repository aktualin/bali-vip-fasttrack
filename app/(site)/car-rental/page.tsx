import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CarIcon, MapPinIcon } from "lucide-react";

import {
  CarFilterControls,
  CarSortSelect,
} from "@/components/site/car-rental/car-filter-controls";
import { CarResultsList } from "@/components/site/car-rental/car-results-list";
import { CarSearchBar } from "@/components/site/car-rental/car-search-bar";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  carFacets,
  getCarCities,
  listCars,
  type CarDriverOption,
  type CarSort,
} from "@/lib/cars";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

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
    <div className="min-h-svh bg-muted/30 pb-16 sm:pb-0">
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

const chipClass =
  "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors";
const chipActive = "border-primary bg-primary text-primary-foreground";
const chipIdle =
  "border-input bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground";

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
      <nav className="text-xs text-muted-foreground" aria-label="Breadcrumb">
        <Link
          href="/"
          className="underline-offset-4 hover:text-foreground hover:underline"
        >
          Home
        </Link>
        <span className="px-1.5" aria-hidden>
          /
        </span>
        <span className="font-medium text-foreground">Car Rental</span>
      </nav>

      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Car Rental
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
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
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
          <MapPinIcon className="size-3.5" />
          Area
        </span>
        <Link
          href={chipHrefAll(params, activeCity ? "area" : "city")}
          className={cn(
            chipClass,
            (activeCity ? activeArea : activeCity) === null ? chipActive : chipIdle,
          )}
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
              className={cn(chipClass, active ? chipActive : chipIdle)}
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
          className={cn(
            "rounded-xl border px-4 py-2.5 text-sm transition-colors",
            !activeClass
              ? "border-primary bg-background font-semibold ring-1 ring-primary"
              : "border-input bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
          )}
        >
          All
          <span className="block text-xs font-normal text-muted-foreground">
            {cars.length} units
          </span>
        </Link>
        {facets.classes.map((item) => (
          <Link
            key={item.name}
            href={chipHref(params, "cls", item.name)}
            className={cn(
              "rounded-xl border px-4 py-2.5 text-sm transition-colors",
              activeClass === item.name
                ? "border-primary bg-background font-semibold ring-1 ring-primary"
                : "border-input bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
            )}
          >
            {item.name}
            <span className="block text-xs font-normal text-muted-foreground">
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
            <p className="text-sm font-semibold">
              {cars.length} cars available
              {activeCity && <Badge variant="secondary" className="ml-2">{activeCity}</Badge>}
              {activeClass && <Badge variant="secondary" className="ml-2">{activeClass}</Badge>}
            </p>
            <CarSortSelect key={`sort-${cardQuery}`} />
          </div>

          {cars.length === 0 ? (
            <Empty className="mt-4 border bg-card py-10">
              <EmptyMedia variant="icon">
                <CarIcon />
              </EmptyMedia>
              <EmptyTitle>No cars match these filters</EmptyTitle>
              <EmptyDescription>
                Try widening the area, dates or price range.
              </EmptyDescription>
            </Empty>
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
    <main className="mx-auto max-w-[1232px] px-4 py-8 lg:px-7">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="mt-6 h-28 rounded-2xl" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <Skeleton className="h-72 rounded-2xl" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    </main>
  );
}
