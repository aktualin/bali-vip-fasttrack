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
  const earliest = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${earliest.getFullYear()}-${pad(earliest.getMonth() + 1)}-${pad(earliest.getDate())}T${pad(earliest.getHours())}:${pad(earliest.getMinutes())}`;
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
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl shadow-sky-900/10 sm:p-6"
    >
      <div className="grid gap-4 md:grid-cols-[1.2fr_1.2fr_1fr_auto] md:items-end">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Airport
          </span>
          <select
            value={airport}
            onChange={(event) => setAirport(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm focus:border-sky-600 focus:outline-none"
          >
            <option value="">All airports</option>
            {airports.map((option) => (
              <option key={option.code} value={option.code}>
                {option.code} — {option.city}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Date & Time
          </span>
          <input
            type="datetime-local"
            value={dateTime}
            min={minDate || undefined}
            onChange={(event) => setDateTime(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm focus:border-sky-600 focus:outline-none"
          />
        </label>

        <div className="relative">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Passengers
          </span>
          <button
            type="button"
            onClick={() => setShowPassengers((open) => !open)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-left text-sm capitalize focus:border-sky-600 focus:outline-none"
          >
            {passengerSummary(counts)}
          </button>
          {showPassengers && (
            <div className="absolute left-0 top-full z-20 mt-2 w-72 rounded-xl border border-zinc-200 bg-white p-3 shadow-lg">
              <PassengerFields counts={counts} onChange={setCounts} />
              <button
                type="button"
                onClick={() => setShowPassengers(false)}
                className="mt-2 w-full rounded-lg bg-sky-600 py-2 text-sm font-medium text-white hover:bg-sky-700"
              >
                Done
              </button>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="rounded-lg bg-sky-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 md:mb-0.5"
        >
          Search Airport Service
        </button>
      </div>
    </form>
  );
}
