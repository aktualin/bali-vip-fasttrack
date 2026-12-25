"use client";

import { categories as productCategories } from "@/lib/categories";
import type { CarCityOption } from "@/lib/cars";
import type {
  TourCountryOption,
  TourDestinationOption,
} from "@/lib/tour-catalog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";

import { CarRentalSearch } from "@/components/home/car-rental-search";
import {
  PassengerFields,
  passengerSummary,
  type PassengerCounts,
} from "./passenger-counter";

export interface AirportOption {
  code: string;
  name: string;
  city: string;
  country: string;
}

export interface SearchDefaults {
  airport?: string;
  date?: string;
  adults?: number;
  children?: number;
  infants?: number;
}

// The store never changes identity-wise (no subscribe notifications); it is
// only a vehicle to read Date.now() exclusively on the client, after
// hydration — reading it during render would break the prerender
// (cacheComponents). Minute-granularity keeps the snapshot stable.
const noopSubscribe = () => () => {};

// Earliest selectable slot is 3 hours from now — the shortest advance-booking
// lead on the site (products may require more; the server action re-validates
// per product). The +8 offset renders the floor in Bali time (WITA, UTC+8),
// because toISOString() is UTC while the picker shows Bali local time.
function getMinSlotSnapshot(): string {
  return new Date(Date.now() + (3 + 8) * 3600000).toISOString().slice(0, 16);
}

const getEmptySnapshot = () => "";

/**
 * tiket.com-style search card: a single white pill tab bar (Airport
 * Service / Car Rental / Tour Package / Activities) stacked over the top
 * edge of a floating white card. This rail is the ONLY category tab bar on
 * the page — it switches every panel inside the card: the airport + date &
 * time + passenger form that submits to /cari/airport-service (airport
 * picker groups airports by country with a "List All" entry), the tour
 * country/destination search when tour data is passed in, and a
 * coming-soon note with a directory link for the categories without a
 * live panel yet.
 */
const categories = [
  { key: "airport", icon: "✈️", label: "Airport Service" },
  { key: "car", icon: "🚗", ...productCategories.CAR_RENTAL },
  { key: "tour", icon: "🗺️", ...productCategories.TOUR_PACKAGE },
  { key: "activity", icon: "🎟️", ...productCategories.ACTIVITY },
] as const;

type CategoryKey = (typeof categories)[number]["key"];

/** Small grey circle with an ×, clears one field (tiket.com clear affordance). */
function ClearButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full bg-[#dfe5ec] text-[#5a6a80] transition hover:bg-[#cfd8e2] hover:text-[#112038]"
    >
      <svg
        width="11"
        height="11"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        aria-hidden
      >
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}

export function SearchPanel({
  airports,
  defaults,
  carDestinations,
  tourCountries,
  tourDestinations,
}: {
  airports: AirportOption[];
  defaults?: SearchDefaults;
  /** Live city/car counts for the Car Rental tab's search panel; without
   * them the tab falls back to the coming-soon panel with a directory link. */
  carDestinations?: CarCityOption[];
  /** Live tour counts for the Tour Package tab's dropdown; without them
   * the tab falls back to the coming-soon panel with a directory link. */
  tourCountries?: TourCountryOption[];
  tourDestinations?: TourDestinationOption[];
}) {
  const router = useRouter();
  const [category, setCategory] = useState<CategoryKey>("airport");
  const [airport, setAirport] = useState(defaults?.airport ?? "");
  const [airportOpen, setAirportOpen] = useState(false);
  const [dateTime, setDateTime] = useState(defaults?.date ?? "");
  const [counts, setCounts] = useState<PassengerCounts>({
    adults: defaults?.adults ?? 1,
    children: defaults?.children ?? 0,
    infants: defaults?.infants ?? 0,
  });
  const [showPassengers, setShowPassengers] = useState(false);
  const tabRail = useRef<HTMLDivElement>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (airport) params.set("airport", airport);
    if (dateTime) params.set("date", dateTime);
    params.set("adults", String(counts.adults));
    params.set("children", String(counts.children));
    params.set("infants", String(counts.infants));
    router.push(`/cari/airport-service?${params.toString()}`);
  }

  // Earliest selectable date: services need advance booking. Empty string
  // on the server/static shell, real value after hydration. Server-side
  // checks (createBooking action) stay authoritative.
  const minDate = useSyncExternalStore(
    noopSubscribe,
    getMinSlotSnapshot,
    getEmptySnapshot,
  );

  const selected = airports.find((option) => option.code === airport);

  // Airports grouped by country, countries in first-seen order.
  const groups: { country: string; items: AirportOption[] }[] = [];
  for (const option of airports) {
    const last = groups[groups.length - 1];
    if (last && last.country === option.country) last.items.push(option);
    else groups.push({ country: option.country, items: [option] });
  }

  const activeCategory = categories.find((item) => item.key === category);

  return (
    <div className="relative">
      {/* Product tab bar: white pill with its own shadow, stacked over the
          top edge of the card; scrolls horizontally with an arrow button
          on narrow screens. */}
      <div className="absolute -top-7 left-1/2 z-20 flex w-max max-w-full -translate-x-1/2 items-center rounded-full bg-white p-1.5 shadow-[0_10px_30px_#071b3347]">
        <div
          ref={tabRail}
          role="tablist"
          aria-label="Search category"
          className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:overflow-visible"
        >
          {categories.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={category === item.key}
              onClick={() => setCategory(item.key)}
              className={`flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2.5 text-sm transition outline-[#1668c9] outline-offset-2 focus-visible:outline-2 sm:px-4 ${
                category === item.key
                  ? "bg-[#e3efff] font-bold text-[#1668c9]"
                  : "font-semibold text-[#5a6a80] hover:bg-[#f2f6fb] hover:text-[#112038]"
              }`}
            >
              <span aria-hidden className="text-base leading-none">
                {item.icon}
              </span>
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Scroll categories"
          onClick={() => {
            const rail = tabRail.current;
            if (rail)
              rail.scrollBy({
                left: rail.clientWidth - 56,
                behavior: "smooth",
              });
          }}
          className="mr-0.5 ml-1 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-[#112038] shadow-[0_3px_12px_#071b3329] ring-1 ring-[#e4e9f0] transition hover:text-[#1668c9] md:hidden"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>

      <div className="rounded-3xl bg-white px-4 pt-12 pb-5 shadow-[0_24px_70px_#05182e59] sm:px-8 sm:pb-6 lg:px-10">
        {category === "airport" ? (
          <>
            {/* Option row: passenger selector with icon + chevron, divider,
                advance-booking note. */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-1">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowPassengers((open) => !open)}
                  aria-expanded={showPassengers}
                  className="flex cursor-pointer items-center gap-2.5 rounded-full py-1 text-[15px] font-bold text-[#112038]"
                >
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="text-[#41506b]"
                    aria-hidden
                  >
                    <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2.2c-4.1 0-7.5 2.3-7.5 5.1V21h15v-1.7c0-2.8-3.4-5.1-7.5-5.1Z" />
                  </svg>
                  {passengerSummary(counts)}
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className={`text-[#41506b] transition ${showPassengers ? "rotate-180" : ""}`}
                    aria-hidden
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                {showPassengers && (
                  <div className="absolute left-0 z-30 mt-3 w-[290px] rounded-2xl border border-ivory-200 bg-white p-4 shadow-[0_18px_50px_#071b3329]">
                    <PassengerFields counts={counts} onChange={setCounts} />
                    <button
                      type="button"
                      onClick={() => setShowPassengers(false)}
                      className="mt-3 w-full cursor-pointer rounded-xl border border-blue-100 bg-white py-2 text-sm font-semibold text-blue-600"
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
              <span aria-hidden className="hidden h-6 w-px bg-[#e4e9f0] sm:block" />
              <p className="flex items-center gap-2 text-sm text-[#71829a]">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="shrink-0 text-[#8a97a8]"
                  aria-hidden
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3.2 2" strokeLinecap="round" />
                </svg>
                Advance booking — earliest slot 3 hours from now.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]"
            >
              <div
                className="relative"
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    setAirportOpen(false);
                }}
              >
                <div className="flex min-h-16 items-center gap-1.5 rounded-[10px] bg-[#f5f7fa] px-4 py-2">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={airportOpen}
                    onClick={() => setAirportOpen((open) => !open)}
                    className="flex min-w-0 flex-1 cursor-pointer flex-col items-start justify-center py-0.5 text-left"
                  >
                    <span className="text-xs font-medium text-[#8a97a8]">
                      Airport
                    </span>
                    <span className="flex w-full items-center gap-2">
                      <span
                        className={`truncate text-[15px] font-bold ${
                          selected ? "text-[#112038]" : "text-[#7d8ba0]"
                        }`}
                      >
                        {selected
                          ? `${selected.code} · ${selected.city} · ${selected.name
                              .replace("I Gusti ", "")
                              .replace(" International Airport", "")}`
                          : "Select airport"}
                      </span>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className={`shrink-0 text-[#41506b] ${airportOpen ? "rotate-180" : ""}`}
                        aria-hidden
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  {selected && (
                    <ClearButton
                      label="Clear airport"
                      onClick={() => setAirport("")}
                    />
                  )}
                </div>
                {airportOpen && (
                  <div
                    role="listbox"
                    aria-label="Airport"
                    className="absolute inset-x-0 z-30 mt-2 max-h-80 overflow-auto rounded-2xl border border-ivory-200 bg-white py-1 shadow-[0_18px_50px_#071b3329]"
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={airport === ""}
                      onClick={() => {
                        setAirport("");
                        setAirportOpen(false);
                      }}
                      className={`block w-full px-3 py-2.5 text-center text-sm font-semibold ${
                        airport === ""
                          ? "bg-blue-50 text-blue-700"
                          : "text-navy-900 hover:bg-ivory-50"
                      }`}
                    >
                      List All
                    </button>
                    {groups.map((group) => (
                      <div key={group.country}>
                        <p className="bg-ivory-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
                          {group.country}
                        </p>
                        {group.items.map((option) => (
                          <button
                            key={option.code}
                            type="button"
                            role="option"
                            aria-selected={airport === option.code}
                            onClick={() => {
                              setAirport(option.code);
                              setAirportOpen(false);
                            }}
                            className={`block w-full px-3 py-2 text-left transition hover:bg-ivory-50 ${
                              airport === option.code ? "bg-blue-50/60" : ""
                            }`}
                          >
                            <span className="block text-sm font-semibold text-navy-900">
                              {option.country}, {option.city}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {option.code} - {option.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <label className="flex min-h-16 items-center gap-1.5 rounded-[10px] bg-[#f5f7fa] px-4 py-2">
                <span className="flex min-w-0 flex-1 flex-col justify-center py-0.5">
                  <span className="text-xs font-medium text-[#8a97a8]">
                    Date & Time
                  </span>
                  <input
                    type="datetime-local"
                    value={dateTime}
                    min={minDate || undefined}
                    onChange={(event) => setDateTime(event.target.value)}
                    className={`w-full bg-transparent text-[15px] font-bold outline-none ${
                      dateTime ? "text-[#112038]" : "text-[#7d8ba0]"
                    }`}
                  />
                </span>
                {dateTime && (
                  <ClearButton
                    label="Clear date & time"
                    onClick={() => setDateTime("")}
                  />
                )}
              </label>

              <button
                type="submit"
                className="flex min-h-16 w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-[#2b7de9] px-8 text-[15px] font-bold text-white transition hover:bg-[#1f6bd2] sm:col-span-2 lg:col-span-1 lg:w-auto"
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden
                >
                  <circle cx="10.5" cy="10.5" r="7.5" />
                  <path d="m16 16 6 6" strokeLinecap="round" />
                </svg>
                Search Airport Service
              </button>
            </form>
          </>
        ) : category === "car" && carDestinations ? (
          <CarRentalSearch destinations={carDestinations} />
        ) : category === "tour" && tourCountries && tourDestinations ? (
          <TourSearch
            countries={tourCountries}
            destinations={tourDestinations}
          />
        ) : (
          /* Coming-soon panel: status note plus the category directory link
             (car rental / activities / tour fallback). */
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[#f5f7fa] px-4 py-3">
            <p className="text-sm text-[#71829a]">
              {activeCategory?.label} is coming soon — airport services are
              open for booking now.
            </p>
            {activeCategory && "directory" in activeCategory ? (
              <Link
                href={activeCategory.directory}
                className="rounded-[8px] bg-[#2b7de9] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1f6bd2]"
              >
                Browse {activeCategory.label} →
              </Link>
            ) : null}
          </div>
        )}

        {/* Info row under a thin divider: real site feature (booking lookup),
            no invented discounts. */}
        <div className="mt-6 flex items-start gap-2.5 border-t border-[#edf1f6] px-1 pt-4 text-sm text-[#71829a]">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="mt-0.5 shrink-0 text-[#2b7de9]"
            aria-hidden
          >
            <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4ZM15 6v12" />
          </svg>
          <p>
            Already have a booking code? Look up your voucher anytime.{" "}
            <Link
              href="/cek-booking"
              className="font-bold text-[#2b7de9] hover:underline"
            >
              Check booking
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Tour Package panel inside the card: free-text search over countries and
 * destinations with a dropdown of live package counts, deep-linking into
 * /tour-package (?q / ?country / ?loc). Ported from the old hero tab widget
 * so the single pill rail owns every category panel.
 */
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
    <div className="relative mt-5">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          router.push(
            trimmed
              ? `/tour-package?q=${encodeURIComponent(draft.trim())}`
              : "/tour-package",
          );
        }}
        className="flex min-h-16 items-center gap-3 rounded-[10px] bg-[#f5f7fa] px-4 py-2"
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="shrink-0 text-[#8a97a8]"
          aria-hidden
        >
          <circle cx="10.5" cy="10.5" r="7.5" />
          <path d="m16 16 6 6" strokeLinecap="round" />
        </svg>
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
          className="min-w-0 flex-1 bg-transparent text-[15px] font-bold text-[#112038] outline-none placeholder:font-medium placeholder:text-[#7d8ba0]"
        />
        <button
          type="submit"
          className="shrink-0 cursor-pointer rounded-[8px] bg-[#2b7de9] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1f6bd2]"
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
          className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-[#edf1f6] bg-white p-4 shadow-[0_18px_50px_#071b3329]"
        >
          {shownCountries.length > 0 && (
            <>
              <p className="text-xs font-bold tracking-wide text-[#8a97a8] uppercase">
                Countries
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {shownCountries.map((option) => (
                  <Link
                    key={option.country}
                    href={`/tour-package?country=${encodeURIComponent(option.country)}`}
                    className="flex items-center gap-2 rounded-full border border-[#e4e9f0] px-4 py-2 text-sm hover:border-[#9cc4ff] hover:bg-[#e3efff]"
                  >
                    <span className="font-semibold text-[#112038]">
                      {option.country}
                    </span>
                    <span className="text-xs text-[#8a97a8]">
                      {option.count} packages
                    </span>
                  </Link>
                ))}
              </div>
            </>
          )}
          {shownDestinations.length > 0 && (
            <>
              <p className="mt-4 text-xs font-bold tracking-wide text-[#8a97a8] uppercase">
                Popular destinations
              </p>
              <ul className="mt-2 divide-y divide-[#edf1f6]">
                {shownDestinations.map((option) => (
                  <li key={`${option.country}-${option.destination}`}>
                    <Link
                      href={`/tour-package?loc=${encodeURIComponent(option.destination)}`}
                      className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 hover:bg-[#f2f6fb]"
                    >
                      <span>
                        <span className="block font-semibold text-[#112038]">
                          {option.destination}
                        </span>
                        <span className="block text-xs text-[#8a97a8]">
                          {option.country}
                        </span>
                      </span>
                      <span className="rounded-full bg-[#e3efff] px-3 py-1 text-xs font-semibold text-[#1668c9]">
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
