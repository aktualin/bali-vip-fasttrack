"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import {
  PassengerFields,
  passengerSummary,
  type PassengerCounts,
} from "./passenger-counter";

interface AirportOption {
  code: string;
  name: string;
  city: string;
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
 * Hero search form (airport / date & time / passengers).
 * Submits as query params to /cari/airport-service.
 */
export function SearchPanel({
  airports,
  defaults,
}: {
  airports: AirportOption[];
  defaults?: SearchDefaults;
}) {
  const router = useRouter();
  const [airport, setAirport] = useState(defaults?.airport ?? "");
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

  return (
    <form onSubmit={handleSubmit} className="mt-6">
      <div className="grid gap-5">
        <label className="block">
          <span className="field-label">Airport</span>
          <select
            value={airport}
            onChange={(event) => setAirport(event.target.value)}
            className="field"
          >
            {airports.length > 1 && <option value="">All airports</option>}
            {airports.map((option) => (
              <option key={option.code} value={option.code}>
                {option.code} · {option.city} ·{" "}
                {option.name
                  .replace("I Gusti ", "")
                  .replace(" International Airport", "")}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="field-label">Date & Time (Bali)</span>
          <input
            type="datetime-local"
            value={dateTime}
            min={minDate || undefined}
            onChange={(event) => setDateTime(event.target.value)}
            className="field"
          />
        </label>

        <div className="relative">
          <span className="field-label">Passengers</span>
          <button
            type="button"
            onClick={() => setShowPassengers((open) => !open)}
            aria-expanded={showPassengers}
            className="field items-center justify-between text-left"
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
            <div className="mt-3 rounded-xl bg-slate-50 p-4">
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

        <button type="submit" className="primary-action">
          Search Airport Service
        </button>
      </div>
    </form>
  );
}
