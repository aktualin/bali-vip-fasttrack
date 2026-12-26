"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPinIcon, SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { RENTAL_TIME_OPTIONS } from "@/lib/rental-times";
import { cn } from "@/lib/utils";

export interface CarSearchInitial {
  city?: string;
  driver?: "with" | "self";
  from?: string;
  to?: string;
  ft?: string;
  rt?: string;
}

const cellClass =
  "flex min-w-[132px] flex-1 flex-col gap-0.5 rounded-lg bg-muted/60 px-4 py-2.5 transition-colors focus-within:bg-muted";
const labelClass = "text-xs font-medium text-muted-foreground";
const controlClass =
  "w-full bg-transparent text-sm font-semibold text-foreground outline-none";

/**
 * Results-page search strip (reference design): Location / Start of Use /
 * Pickup Time / End / Return Time / Driver in one grey-cell row with a
 * primary "Search Cars" CTA. Submits a GET to /car-rental so filtered results
 * stay shareable and prerender-friendly. Initial values come from props
 * (never from useSearchParams) so the component prerenders safely. Native
 * inputs/selects only — the query-string contract (city/driver/from/to/ft/rt)
 * is built in the submit handler.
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
      className="flex flex-wrap items-stretch gap-2 rounded-2xl border bg-card p-3 shadow-sm"
    >
      <label className={cn(cellClass, "min-w-[180px] flex-[1.4]")}>
        <span className={labelClass}>Location</span>
        <span className="flex items-center gap-1.5">
          <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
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

      <label className={cn(cellClass, "min-w-[92px] flex-[0.6]")}>
        <span className={labelClass}>Pickup Time</span>
        <select
          value={ft}
          onChange={(event) => setFt(event.target.value)}
          aria-label="Pickup time"
          className={cn(controlClass, "cursor-pointer")}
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

      <label className={cn(cellClass, "min-w-[92px] flex-[0.6]")}>
        <span className={labelClass}>Return Time</span>
        <select
          value={rt}
          onChange={(event) => setRt(event.target.value)}
          aria-label="Return time"
          className={cn(controlClass, "cursor-pointer")}
        >
          {RENTAL_TIME_OPTIONS.map((time) => (
            <option key={time}>{time}</option>
          ))}
        </select>
      </label>

      <label className={cn(cellClass, "min-w-[120px] flex-[0.8]")}>
        <span className={labelClass}>Driver</span>
        <select
          value={driver}
          onChange={(event) => setDriver(event.target.value as "with" | "self")}
          aria-label="Driver option"
          className={cn(controlClass, "cursor-pointer")}
        >
          <option value="with">With Driver</option>
          <option value="self">Self-drive</option>
        </select>
      </label>

      <Button
        type="submit"
        className="self-stretch gap-2 rounded-lg px-6"
      >
        <SearchIcon />
        Search Cars
      </Button>
    </form>
  );
}
