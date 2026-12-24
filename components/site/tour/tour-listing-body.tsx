"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { formatUsd } from "@/lib/format";
import type {
  TourCountryOption,
  TourDestinationOption,
  TourFilter,
  TourSummaryDto,
} from "@/lib/tour-catalog";

interface TourListingBodyProps {
  countries: TourCountryOption[];
  destinations: TourDestinationOption[];
  tours: TourSummaryDto[];
  allTours: TourSummaryDto[];
  filter: TourFilter;
  initialQuery: string;
}

/**
 * Search bar + filter sidebar + results grid. The title search filters
 * client-side over the whole catalog and overrides the loc/country filter
 * while active, exactly like tondest's listing search.
 */
export function TourListingBody({
  countries,
  destinations,
  tours,
  allTours,
  filter,
  initialQuery,
}: TourListingBodyProps) {
  const [query, setQuery] = useState(initialQuery);
  const [draft, setDraft] = useState(initialQuery);

  const trimmed = query.trim().toLowerCase();
  const searching = trimmed.length > 0;
  const visible = searching
    ? allTours.filter(
        (tour) =>
          tour.name.toLowerCase().includes(trimmed) ||
          tour.destination.toLowerCase().includes(trimmed),
      )
    : tours;

  const heading = searching
    ? "All Tour Packages"
    : filter.loc
      ? `Tours in ${filter.loc}`
      : filter.country
        ? `Tours in ${filter.country}`
        : "All Tour Packages";

  const activeChip = filter.loc ?? filter.country;

  return (
    <>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(draft);
        }}
        className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-lg"
      >
        <span aria-hidden className="pl-2 text-slate-400">
          🔍
        </span>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search a country or tour destination…"
          aria-label="Search tours"
          className="min-w-0 flex-1 border-0 bg-transparent text-navy-900 outline-none placeholder:text-slate-400"
        />
        {activeChip && !searching && (
          <Link
            href="/tour-package"
            className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700"
          >
            ✕ {activeChip}
          </Link>
        )}
        {searching && (
          <button
            type="button"
            onClick={() => {
              setDraft("");
              setQuery("");
            }}
            className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700"
          >
            ✕ {query}
          </button>
        )}
        <button
          type="submit"
          className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
        >
          Search
        </button>
      </form>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-6">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              🌍 Countries
            </h2>
            <ul className="mt-3 space-y-1 text-sm">
              <SidebarLink
                href="/tour-package"
                label="All"
                count={allTours.length}
                active={!filter.country && !filter.loc && !searching}
              />
              {countries.map((option) => (
                <SidebarLink
                  key={option.country}
                  href={`/tour-package?country=${encodeURIComponent(option.country)}`}
                  label={option.country}
                  count={option.count}
                  active={filter.country === option.country && !searching}
                />
              ))}
            </ul>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              📍 Destinations
            </h2>
            <ul className="mt-3 space-y-1 text-sm">
              <SidebarLink
                href="/tour-package"
                label="All"
                active={!filter.loc && !searching}
              />
              {destinations.map((option) => (
                <SidebarLink
                  key={`${option.country}-${option.destination}`}
                  href={`/tour-package?loc=${encodeURIComponent(option.destination)}`}
                  label={option.destination}
                  count={option.count}
                  active={filter.loc === option.destination && !searching}
                />
              ))}
            </ul>
          </div>
          {(filter.loc || filter.country) && (
            <Link
              href="/tour-package"
              className="inline-block text-sm font-medium text-blue-600 hover:underline"
            >
              ✕ Reset filters
            </Link>
          )}
        </aside>

        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              {heading} ·{" "}
              <span className="font-normal text-slate-500">
                {visible.length} packages
              </span>
            </h2>
            {(filter.loc || filter.country) && (
              <Link
                href="/tour-package"
                className="text-sm font-medium text-blue-600 hover:underline"
              >
                View all
              </Link>
            )}
          </div>

          {!visible.length && (
            <p className="mt-6 rounded-2xl bg-white p-6 text-slate-600 shadow-sm">
              No tour packages match your search yet — try another destination.
            </p>
          )}

          <div className="mt-5 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((tour, index) => (
              <TourCard key={tour.id} tour={tour} priority={index === 0} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function SidebarLink({
  href,
  label,
  count,
  active,
}: {
  href: string;
  label: string;
  count?: number;
  active?: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        className={
          active
            ? "flex justify-between rounded-lg bg-orange-50 px-3 py-2 font-semibold text-orange-700"
            : "flex justify-between rounded-lg px-3 py-2 text-slate-600 hover:bg-ivory-50"
        }
      >
        <span>{label}</span>
        {count !== undefined && <span className="text-slate-400">{count}</span>}
      </Link>
    </li>
  );
}

function TourCard({ tour, priority }: { tour: TourSummaryDto; priority: boolean }) {
  return (
    <Link
      href={`/tour-package/${tour.slug}`}
      className="overflow-hidden rounded-2xl bg-white shadow-sm transition hover:shadow-lg"
    >
      <div className="relative">
        {tour.imageUrl && (
          <Image
            src={tour.imageUrl}
            alt={tour.imageAlt ?? tour.name}
            width={480}
            height={270}
            loading={priority ? "eager" : "lazy"}
            unoptimized
            className="aspect-video w-full object-cover"
          />
        )}
        <span className="absolute bottom-3 left-3 rounded-full bg-navy-900/70 px-3 py-1 text-xs font-medium text-white">
          📍 {tour.destination}
        </span>
      </div>
      <div className="p-4">
        <h3 className="font-bold text-navy-900">{tour.name}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>
            📅 {tour.durationDays} day{tour.durationDays > 1 ? "s" : ""}
          </span>
          <span>📍 {tour.destination}</span>
          {tour.packageTag && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
              {tour.packageTag}
            </span>
          )}
        </div>
        <p className="mt-3 text-sm font-semibold text-orange-600">
          from {formatUsd(tour.priceFromUsd)}
          <span className="font-normal text-slate-500">/person</span>
        </p>
      </div>
    </Link>
  );
}
