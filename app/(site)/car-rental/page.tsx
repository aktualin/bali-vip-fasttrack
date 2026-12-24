import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  CarFilterControls,
  CarSortSelect,
} from "@/components/site/car-rental/car-filter-controls";
import { CarSearchBar } from "@/components/site/car-rental/car-search-bar";
import {
  carFacets,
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
  return `/car-rental?${query.toString()}`;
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
    area: params.get("city") ?? undefined,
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

  const [cars, facets] = await Promise.all([
    listCars(filters),
    carFacets(filters),
  ]);

  const activeArea = params.get("city");
  const activeClass = params.get("cls");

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
          areas={facets.areas.map((area) => area.name)}
          initial={{
            city: params.get("city") ?? undefined,
            driver: params.get("driver") === "self" ? "self" : "with",
            from: params.get("from") ?? undefined,
            to: params.get("to") ?? undefined,
            ft: params.get("ft") ?? undefined,
            rt: params.get("rt") ?? undefined,
          }}
        />
      </div>

      {/* Area chips */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500">📍 Area :</span>
        <Link
          href={chipHref(params, "city", null)}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
            !activeArea
              ? "border-orange-400 bg-orange-50 text-orange-600"
              : "border-ivory-300 bg-white text-navy-900/70 hover:border-blue-300"
          }`}
        >
          All
        </Link>
        {facets.areas.map((area) => (
          <Link
            key={area.name}
            href={chipHref(params, "city", area.name)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              activeArea === area.name
                ? "border-orange-400 bg-orange-50 text-orange-600"
                : "border-ivory-300 bg-white text-navy-900/70 hover:border-blue-300"
            }`}
          >
            {area.name}
          </Link>
        ))}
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
        <CarFilterControls maxPriceUsd={facets.maxPriceUsd} />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-navy-900">
              {cars.length} cars available
            </p>
            <CarSortSelect />
          </div>

          {cars.length === 0 ? (
            <p className="form-panel mt-4 text-sm text-slate-600">
              No cars match these filters yet — try widening the area, dates or
              price range.
            </p>
          ) : (
            <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {cars.map((car) => (
                <CarCard key={car.id} car={car} params={params} />
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function CarCard({
  car,
  params,
}: {
  car: Awaited<ReturnType<typeof listCars>>[number];
  params: URLSearchParams;
}) {
  const query = new URLSearchParams();
  for (const key of ["city", "driver", "from", "to", "ft", "rt"]) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  const href = `/car-rental/${car.slug}${query.toString() ? `?${query}` : ""}`;
  const profile = car.profile;

  return (
    <Link
      href={href}
      className="form-panel group flex flex-col overflow-hidden !p-0 transition hover:shadow-[0_16px_44px_#071b3320]"
    >
      <div className="flex h-40 items-center justify-center bg-ivory-100">
        {car.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={car.image.url}
            alt={car.image.alt ?? car.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-4xl" aria-hidden>
            🚗
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="font-display text-lg font-semibold text-navy-900">
          {car.name}
          <span className="ml-1 text-xs font-normal text-slate-500">
            or similar {profile.vehicleClass}
          </span>
        </p>
        <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
          <span>👥 {profile.seats}</span>
          <span>🔄 {profile.transmission === "AUTOMATIC" ? "Automatic" : "Manual"}</span>
          <span>📍 {profile.area}</span>
        </p>
        <p className="mt-2 flex flex-wrap gap-1.5">
          {profile.amenities.slice(0, 3).map((amenity) => (
            <span
              key={amenity}
              className="rounded-full bg-ivory-100 px-2.5 py-1 text-[11px] font-medium text-navy-900/70"
            >
              {amenity}
            </span>
          ))}
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            {car.packages.some((pkg) => pkg.driverOption === "WITH_DRIVER")
              ? "🧑‍✈️ With Driver"
              : "🔑 Self-drive"}
          </span>
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <p>
            <span className="font-display text-xl font-bold text-navy-900">
              {formatUsd(car.fromPriceUsd)}
            </span>
            <span className="block text-[11px] text-slate-500">
              from price / day
            </span>
          </p>
          <span className="rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition group-hover:bg-blue-700">
            View Deal ›
          </span>
        </div>
      </div>
    </Link>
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
