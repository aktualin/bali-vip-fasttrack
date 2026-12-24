"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import type {
  TourCountryOption,
  TourDestinationOption,
} from "@/lib/tour-catalog";

type Tab = "airport" | "tour" | "car" | "activity";

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: "airport", icon: "✈️", label: "Airport Service" },
  { id: "car", icon: "🚗", label: "Car Rental" },
  { id: "tour", icon: "🗺️", label: "Tour Package" },
  { id: "activity", icon: "🎟️", label: "Activities" },
];

interface CategorySearchTabsProps {
  airportPanel: ReactNode;
  tourCountries: TourCountryOption[];
  tourDestinations: TourDestinationOption[];
}

/**
 * Home hero finder with tondest's four category tabs. The airport tab keeps
 * the existing SearchPanel; the tour tab adds the country/destination
 * dropdown; car rental and activities point at their (coming-soon) routes.
 */
export function CategorySearchTabs({
  airportPanel,
  tourCountries,
  tourDestinations,
}: CategorySearchTabsProps) {
  const [tab, setTab] = useState<Tab>("airport");

  return (
    <div>
      <div
        role="tablist"
        aria-label="Search categories"
        className="mx-auto flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-full bg-white p-1.5 shadow-lg"
      >
        {TABS.map((entry) => (
          <button
            key={entry.id}
            role="tab"
            aria-selected={tab === entry.id}
            onClick={() => setTab(entry.id)}
            className={
              tab === entry.id
                ? "rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700"
                : "rounded-full px-4 py-2 text-sm font-medium text-slate-600 hover:bg-ivory-50"
            }
          >
            {entry.icon} {entry.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tab === "airport" && airportPanel}
        {tab === "tour" && (
          <TourSearch
            countries={tourCountries}
            destinations={tourDestinations}
          />
        )}
        {tab === "car" && (
          <SimpleTabPanel
            href="/car-rental"
            cta="Browse Cars"
            placeholder="Car rental is coming soon — browse the route"
          />
        )}
        {tab === "activity" && (
          <SimpleTabPanel
            href="/activity"
            cta="Browse Activities"
            placeholder="Activities are coming soon — browse the route"
          />
        )}
      </div>
    </div>
  );
}

function TourSearch({
  countries,
  destinations,
}: {
  countries: TourCountryOption[];
  destinations: TourDestinationOption[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);

  const trimmed = draft.trim().toLowerCase();
  const shownDestinations = trimmed
    ? destinations.filter(
        (option) =>
          option.destination.toLowerCase().includes(trimmed) ||
          option.country.toLowerCase().includes(trimmed),
      )
    : destinations;
  const shownCountries = trimmed
    ? countries.filter((option) =>
        option.country.toLowerCase().includes(trimmed),
      )
    : countries;

  return (
    <div className="relative mx-auto max-w-3xl">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          router.push(
            trimmed ? `/tour-package?q=${encodeURIComponent(draft.trim())}` : "/tour-package",
          );
        }}
        className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-lg"
      >
        <span aria-hidden className="pl-2 text-slate-400">
          🔍
        </span>
        <input
          value={draft}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            setDraft(event.target.value);
            setOpen(true);
          }}
          placeholder="Search country or destination…"
          aria-label="Search country or destination"
          className="min-w-0 flex-1 border-0 bg-transparent text-navy-900 outline-none placeholder:text-slate-400"
        />
        <button
          type="submit"
          className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
        >
          Search Tours
        </button>
      </form>

      {open && (shownCountries.length > 0 || shownDestinations.length > 0) && (
        // preventDefault on mousedown keeps the input focused, so the panel
        // stays mounted until the click on a destination link completes
        // (otherwise onBlur unmounts it mid-click and the click lands on
        // whatever sits beneath the dropdown).
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-2 rounded-2xl bg-white p-4 shadow-xl"
        >
          {shownCountries.length > 0 && (
            <>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                🌍 Countries
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {shownCountries.map((option) => (
                  <Link
                    key={option.country}
                    href={`/tour-package?country=${encodeURIComponent(option.country)}`}
                    className="flex items-center gap-2 rounded-full border border-ivory-200 px-4 py-2 text-sm hover:border-blue-300 hover:bg-blue-50"
                  >
                    <span className="font-semibold">{option.country}</span>
                    <span className="text-xs text-slate-400">
                      {option.count} packages
                    </span>
                  </Link>
                ))}
              </div>
            </>
          )}
          {shownDestinations.length > 0 && (
            <>
              <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                📍 Popular destinations
              </p>
              <ul className="mt-2 divide-y divide-ivory-100">
                {shownDestinations.map((option) => (
                  <li key={`${option.country}-${option.destination}`}>
                    <Link
                      href={`/tour-package?loc=${encodeURIComponent(option.destination)}`}
                      className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 hover:bg-ivory-50"
                    >
                      <span>
                        <span className="block font-semibold">
                          {option.destination}
                        </span>
                        <span className="block text-xs text-slate-500">
                          📍 {option.country}
                        </span>
                      </span>
                      <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
                        {option.count} packages
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SimpleTabPanel({
  href,
  cta,
  placeholder,
}: {
  href: string;
  cta: string;
  placeholder: string;
}) {
  return (
    <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl bg-white p-3 shadow-lg">
      <span aria-hidden className="pl-2 text-slate-400">
        🔍
      </span>
      <p className="min-w-0 flex-1 truncate text-sm text-slate-500">{placeholder}</p>
      <Link
        href={href}
        className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
      >
        {cta}
      </Link>
    </div>
  );
}
