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

const cellClass =
  "flex min-w-[132px] flex-1 flex-col gap-0.5 rounded-xl bg-[#f4f6f9] px-4 py-2.5";
const labelClass = "text-xs font-bold text-[#5a6a80]";
const controlClass =
  "w-full bg-transparent text-sm font-semibold text-[#112038] outline-none";

/**
 * Results-page search strip (reference design): Location / Start of Use /
 * Pickup Time / End / Return Time / Driver in one grey-cell row with an
 * orange "Search Cars" CTA. Submits a GET to /car-rental so filtered results
 * stay shareable and prerender-friendly. Initial values come from props
 * (never from useSearchParams) so the component prerenders safely.
 */
export function CarSearchBar({
  cities,
  initial,
}: {
  cities: string[];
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
    const query = new URLSearchParams(window.location.search);
    if (city.trim()) query.set("city", city.trim());
    else query.delete("city");
    // A new destination invalidates the sub-area chip selection.
    if (city.trim() !== (initial?.city ?? "")) query.delete("area");
    query.set("driver", driver);
    if (from) query.set("from", from);
    else query.delete("from");
    if (to) query.set("to", to);
    else query.delete("to");
    query.set("ft", ft);
    query.set("rt", rt);
    query.delete("page");
    router.push(`/car-rental?${query.toString()}`);
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-wrap items-stretch gap-2 rounded-2xl bg-white p-3 shadow-[0_10px_30px_#071b3314]"
    >
      <label className={`${cellClass} min-w-[180px] flex-[1.4]`}>
        <span className={labelClass}>Location</span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="text-orange-500">
            📍
          </span>
          <input
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="All destinations"
            aria-label="Location"
            list="car-rental-cities"
            className={controlClass}
          />
        </span>
        <datalist id="car-rental-cities">
          {cities.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </label>

      <label className={cellClass}>
        <span className={labelClass}>Start of Use</span>
        <input
          type="date"
          value={from}
          onChange={(event) => {
            setFrom(event.target.value);
            if (to && to < event.target.value) setTo(event.target.value);
          }}
          aria-label="Start of use"
          className={controlClass}
        />
      </label>

      <label className={`${cellClass} min-w-[92px] flex-[0.6]`}>
        <span className={labelClass}>Pickup Time</span>
        <select
          value={ft}
          onChange={(event) => setFt(event.target.value)}
          aria-label="Pickup time"
          className={`${controlClass} cursor-pointer`}
        >
          {RENTAL_TIME_OPTIONS.map((time) => (
            <option key={time}>{time}</option>
          ))}
        </select>
      </label>

      <label className={cellClass}>
        <span className={labelClass}>End</span>
        <input
          type="date"
          value={to}
          min={from || undefined}
          onChange={(event) => setTo(event.target.value)}
          aria-label="End of use"
          className={controlClass}
        />
      </label>

      <label className={`${cellClass} min-w-[92px] flex-[0.6]`}>
        <span className={labelClass}>Return Time</span>
        <select
          value={rt}
          onChange={(event) => setRt(event.target.value)}
          aria-label="Return time"
          className={`${controlClass} cursor-pointer`}
        >
          {RENTAL_TIME_OPTIONS.map((time) => (
            <option key={time}>{time}</option>
          ))}
        </select>
      </label>

      <label className={`${cellClass} min-w-[120px] flex-[0.8]`}>
        <span className={labelClass}>Driver</span>
        <select
          value={driver}
          onChange={(event) => setDriver(event.target.value as "with" | "self")}
          aria-label="Driver option"
          className={`${controlClass} cursor-pointer`}
        >
          <option value="with">With Driver</option>
          <option value="self">Self-drive</option>
        </select>
      </label>

      <button
        type="submit"
        className="flex cursor-pointer items-center gap-2 self-stretch rounded-xl bg-orange-500 px-6 py-3 text-sm font-bold text-white transition hover:bg-orange-600"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          aria-hidden
        >
          <circle cx="10.5" cy="10.5" r="7.5" />
          <path d="m16 16 6 6" strokeLinecap="round" />
        </svg>
        Search Cars
      </button>
    </form>
  );
}
