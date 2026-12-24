"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { InfiniteScroll } from "@/components/site/infinite-scroll";
import type { CarCard } from "@/lib/cars";
import { formatUsd } from "@/lib/format";
import { PER_PAGE } from "@/lib/pagination";

/** Small glyphs for the spec chips (reference design). */
const AMENITY_ICONS: Record<string, string> = {
  AC: "❄️",
  Audio: "🎵",
  "USB charging": "🔌",
  "Leather seats": "💺",
  "Reclining seats": "💺",
};

/**
 * Scroll-down car listing (owner decision: user pages never show numbered
 * pagination). The full filtered list arrives server-rendered; `shown`
 * reveals one PER_PAGE chunk at a time and mirrors progress into `?page=`
 * via replaceState inside the load-more handler (never during render).
 * Filter/sort changes re-render the page with a new key, resetting `shown`.
 */
export function CarResultsList({
  cars,
  initialPage,
  cardQuery,
}: {
  cars: CarCard[];
  initialPage: number;
  /** Preserved search params (city/driver/dates) for the card links. */
  cardQuery: string;
}) {
  const [shown, setShown] = useState(initialPage * PER_PAGE);
  const shownCount = Math.min(shown, cars.length);
  const hasMore = shownCount < cars.length;
  const visible = useMemo(() => cars.slice(0, shownCount), [cars, shownCount]);

  function syncUrl(count: number) {
    const chunk = Math.ceil(count / PER_PAGE);
    const url = new URL(window.location.href);
    if (chunk > 1) url.searchParams.set("page", String(chunk));
    else url.searchParams.delete("page");
    window.history.replaceState(null, "", url);
  }

  function loadMore() {
    const next = Math.min(shown + PER_PAGE, cars.length);
    if (next <= shown) return;
    setShown(next);
    syncUrl(next);
  }

  return (
    <>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((car) => (
          <CarCard key={car.id} car={car} cardQuery={cardQuery} />
        ))}
      </div>
      <InfiniteScroll
        hasMore={hasMore}
        shownCount={shownCount}
        onLoadMore={loadMore}
        total={cars.length}
        unitLabel="cars"
      />
    </>
  );
}

function CarCard({ car, cardQuery }: { car: CarCard; cardQuery: string }) {
  const profile = car.profile;
  const href = `/car-rental/${car.slug}${cardQuery ? `?${cardQuery}` : ""}`;

  return (
    <Link
      href={href}
      className="form-panel group flex flex-col overflow-hidden !p-0 transition hover:shadow-[0_16px_44px_#071b3320]"
    >
      <div className="relative flex h-40 items-center justify-center bg-ivory-100">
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
        {/* Reference design: lead-time badge over the fleet photo. */}
        <span className="absolute top-2 left-2 rounded-md bg-[#000000a6] px-2.5 py-1 text-[11px] font-semibold text-white">
          ⏳ Minimum booking {car.minAdvanceHours} hrs in advance
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="font-display text-lg font-semibold text-navy-900">
          {car.name}
          <span className="ml-1 text-xs font-normal text-slate-500">
            or similar {profile.vehicleClass}
          </span>
        </p>
        <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
          <span title="Seats">👥 {profile.seats}</span>
          <span title="Luggage">🧳 {profile.luggage}</span>
          <span>
            🔄 {profile.transmission === "AUTOMATIC" ? "Automatic" : "Manual"}
          </span>
        </p>
        <p className="mt-1 text-xs text-slate-600">
          📍 {profile.city}
          {profile.area !== profile.city ? ` · ${profile.area}` : ""}
        </p>
        <p className="mt-2 flex flex-wrap gap-1.5">
          {profile.amenities.slice(0, 3).map((amenity) => (
            <span
              key={amenity}
              className="rounded-full bg-ivory-100 px-2.5 py-1 text-[11px] font-medium text-navy-900/70"
            >
              {AMENITY_ICONS[amenity] ? `${AMENITY_ICONS[amenity]} ` : ""}
              {amenity}
            </span>
          ))}
          {profile.fuel && (
            <span className="rounded-full bg-ivory-100 px-2.5 py-1 text-[11px] font-medium text-navy-900/70">
              ⛽ {profile.fuel}
            </span>
          )}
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
