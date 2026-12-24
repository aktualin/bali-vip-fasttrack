"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { RENTAL_TIME_OPTIONS } from "@/lib/rental-times";

export interface CarSearchInitial {
  city?: string;
  driver?: "with" | "self";
  from?: string;
  to?: string;
  ft?: string;
  rt?: string;
}

/**
 * tondest-style car-rental search card: city/area picker, driver option,
 * start & end date + time. Submits as a GET to /car-rental so results are
 * shareable URLs and stay prerender-friendly. Initial values come from
 * props (never from useSearchParams) so the component prerenders safely.
 */
export function CarSearchBar({
  areas,
  compact,
  initial,
}: {
  areas: string[];
  /** Compact variant for the home hero panel. */
  compact?: boolean;
  initial?: CarSearchInitial;
}) {
  const router = useRouter();
  const [city, setCity] = useState(initial?.city ?? "");
  const [driver, setDriver] = useState<"with" | "self">(
    initial?.driver === "self" ? "self" : "with",
  );
  const [from, setFrom] = useState(initial?.from ?? "");
  const [to, setTo] = useState(initial?.to ?? "");
  const [ft, setFt] = useState(initial?.ft ?? "10:00");
  const [rt, setRt] = useState(initial?.rt ?? "10:00");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const query = new URLSearchParams();
    if (city) query.set("city", city);
    query.set("driver", driver);
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    query.set("ft", ft);
    query.set("rt", rt);
    router.push(`/car-rental?${query.toString()}`);
  }

  return (
    <form
      onSubmit={submit}
      className={
        compact
          ? "grid gap-4 sm:grid-cols-2"
          : "form-panel grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
      }
    >
      <label className="block">
        <span className="field-label">City / area :</span>
        <input
          list="car-areas"
          value={city}
          onChange={(event) => setCity(event.target.value)}
          placeholder="Airport, city, area…"
          className="field"
        />
        <datalist id="car-areas">
          {areas.map((area) => (
            <option key={area} value={area} />
          ))}
        </datalist>
      </label>

      <div>
        <span className="field-label">Driver option :</span>
        <div
          role="radiogroup"
          aria-label="Driver option"
          className="field flex items-center gap-4"
        >
          {(
            [
              ["with", "With Driver"],
              ["self", "Self-drive"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-navy-900"
            >
              <input
                type="radio"
                name="driverOption"
                checked={driver === value}
                onChange={() => setDriver(value)}
                className="h-4 w-4 accent-blue-600"
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="field-label">Start date & time :</span>
        <div className="flex gap-2">
          <input
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              if (to && to < event.target.value) setTo(event.target.value);
            }}
            className="field"
          />
          <select
            value={ft}
            onChange={(event) => setFt(event.target.value)}
            aria-label="Pickup time"
            className="field w-24"
          >
            {RENTAL_TIME_OPTIONS.map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </div>
      </label>

      <label className="block">
        <span className="field-label">End date & time :</span>
        <div className="flex gap-2">
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
            className="field"
          />
          <select
            value={rt}
            onChange={(event) => setRt(event.target.value)}
            aria-label="Return time"
            className="field w-24"
          >
            {RENTAL_TIME_OPTIONS.map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </div>
      </label>

      <div className={compact ? "sm:col-span-2" : ""}>
        {compact && <span className="field-label">&nbsp;</span>}
        <button type="submit" className="primary-action w-full sm:w-auto">
          🔍 Search Car Rental
        </button>
      </div>
    </form>
  );
}
