"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { CarSearchBar } from "./car-rental/car-search-bar";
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

function getTomorrowSnapshot(): string {
  return new Date(Date.now() + (24 + 8) * 3600000).toISOString().slice(0, 16);
}

const getEmptySnapshot = () => "";

/**
 * tondest.com-style search card: category tabs (Airport Service / Car
 * Rental / Tour Package / Activities) above an airport + date & time +
 * passenger form that submits to /cari/airport-service. The airport picker
 * groups airports by country with a "List All" entry, like tondest. Only
 * Airport Service has a live form today; the other categories are not
 * launched yet and say so instead of dead-ending.
 */
const categories = [
  { key: "airport", icon: "✈️", label: "Airport Service" },
  { key: "car", icon: "🚗", label: "Car Rental" },
  { key: "tour", icon: "🗺️", label: "Tour Package" },
  { key: "activity", icon: "🎟️", label: "Activities" },
] as const;

type CategoryKey = (typeof categories)[number]["key"];

export function SearchPanel({
  airports,
  defaults,
  carAreas,
}: {
  airports: AirportOption[];
  defaults?: SearchDefaults;
  /** Areas offered by the car-rental catalog (Car Rental tab). */
  carAreas?: string[];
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
    getTomorrowSnapshot,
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
    <div className="rounded-2xl border border-ivory-200 bg-white/95 p-4 text-left shadow-[0_14px_44px_#071b3324] backdrop-blur sm:p-5">
      <div
        role="tablist"
        aria-label="Search category"
        className="flex flex-wrap items-center gap-1 rounded-full bg-ivory-100 p-1"
      >
        {categories.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={category === item.key}
            onClick={() => setCategory(item.key)}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${
              category === item.key
                ? "bg-blue-50 text-blue-700"
                : "text-navy-900/60 hover:text-navy-900"
            }`}
          >
            <span aria-hidden>{item.icon}</span>
            {item.label}
          </button>
        ))}
      </div>

      {category === "airport" ? (
        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 sm:grid-cols-3">
          <div
            className="relative"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setAirportOpen(false);
            }}
          >
            <span className="field-label">Airport :</span>
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={airportOpen}
              onClick={() => setAirportOpen((open) => !open)}
              className="field flex items-center justify-between gap-2 text-left"
            >
              <span className={selected ? "" : "text-slate-400"}>
                {selected
                  ? `${selected.code} · ${selected.city} · ${selected.name
                      .replace("I Gusti ", "")
                      .replace(" International Airport", "")}`
                  : "Select airport"}
              </span>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className={airportOpen ? "rotate-180" : ""}
                aria-hidden
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {airportOpen && (
              <div
                role="listbox"
                aria-label="Airport"
                className="absolute inset-x-0 z-30 mt-2 max-h-80 overflow-auto rounded-xl border border-ivory-200 bg-white py-1 shadow-lg"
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

          <label className="block">
            <span className="field-label">Date & Time :</span>
            <input
              type="datetime-local"
              value={dateTime}
              min={minDate || undefined}
              onChange={(event) => setDateTime(event.target.value)}
              className="field"
            />
          </label>

          <div className="relative">
            <span className="field-label">Passenger :</span>
            <button
              type="button"
              onClick={() => setShowPassengers((open) => !open)}
              aria-expanded={showPassengers}
              className="field flex items-center justify-between gap-2 text-left"
            >
              <span>{passengerSummary(counts)}</span>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className={showPassengers ? "rotate-180" : ""}
                aria-hidden
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {showPassengers && (
              <div className="absolute inset-x-0 z-30 mt-2 rounded-xl border border-ivory-200 bg-white p-4 shadow-lg">
                <PassengerFields counts={counts} onChange={setCounts} />
                <button
                  type="button"
                  onClick={() => setShowPassengers(false)}
                  className="mt-3 w-full rounded-xl border border-blue-100 bg-white py-2 text-sm font-semibold text-blue-600"
                >
                  Done
                </button>
              </div>
            )}
          </div>

          <div className="flex sm:col-span-3 sm:justify-end">
            <button
              type="submit"
              className="primary-action flex w-full items-center justify-center gap-2 sm:w-auto"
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
          </div>
        </form>
      ) : category === "car" ? (
        <div className="mt-4">
          <CarSearchBar areas={carAreas ?? []} compact />
        </div>
      ) : (
        <p
          role="status"
          className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800"
        >
          {activeCategory?.label} is coming soon — airport services and car
          rental are open for booking now.
        </p>
      )}
    </div>
  );
}
