"use client";

import { useState, useSyncExternalStore, useTransition } from "react";

import { createBooking } from "@/app/(site)/airport/actions";
import { formatUsd } from "@/lib/format";

import { PassengerFields, type PassengerCounts } from "./passenger-counter";

interface BookingPanelProps {
  productId: string;
  priceAdultUsd: number;
  priceChildUsd: number;
  priceInfantUsd: number;
  minAdvanceHours: number;
  defaults?: {
    date?: string;
    adults?: number;
    children?: number;
    infants?: number;
  };
}

const noopSubscribe = () => () => {};

export function BookingPanel({
  productId,
  priceAdultUsd,
  priceChildUsd,
  priceInfantUsd,
  minAdvanceHours,
  defaults,
}: BookingPanelProps) {
  const [pending, startTransition] = useTransition();

  // Local state lives in an inner component so defaults from the URL can
  // change without remounting issues; keep it simple with useState here.
  const [date, setDate] = useState(defaults?.date ?? "");
  const [counts, setCounts] = useState<PassengerCounts>({
    adults: defaults?.adults ?? 1,
    children: defaults?.children ?? 0,
    infants: defaults?.infants ?? 0,
  });
  const [error, setError] = useState<string | null>(null);

  const total =
    counts.adults * priceAdultUsd +
    counts.children * priceChildUsd +
    counts.infants * priceInfantUsd;

  // Current time must not be read during render (cacheComponents prerender).
  // useSyncExternalStore keeps Date.now() client-only: the static shell gets
  // no `min` constraint, the hydrated client gets the real one. The server
  // action re-validates authoritatively. Minute-granularity snapshot is
  // stable across renders.
  const minDateValue = useSyncExternalStore(
    noopSubscribe,
    () => toLocalInputValue(new Date(Date.now() + minAdvanceHours * 60 * 60 * 1000)),
    () => undefined,
  );
  const dateTooSoon =
    minDateValue !== undefined &&
    date !== "" &&
    new Date(date).getTime() < new Date(minDateValue).getTime();

  function handleBook() {
    setError(null);
    if (!date) {
      setError("Please select the flight date & time.");
      return;
    }
    if (dateTooSoon) {
      setError(`Please book at least ${minAdvanceHours} hours ahead.`);
      return;
    }
    startTransition(async () => {
      const result = await createBooking({
        productId,
        serviceDate: date,
        adults: counts.adults,
        children: counts.children,
        infants: counts.infants,
      });
      // On success the action redirects; we only get here on error.
      if (result?.error) setError(result.error);
    });
  }

  return (
    <aside className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-lg lg:sticky lg:top-24">
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-xs text-zinc-400">Starting from</p>
          <p className="text-2xl font-bold text-zinc-950">
            {formatUsd(priceAdultUsd)}
            <span className="text-sm font-normal text-zinc-400"> / adult</span>
          </p>
        </div>
        {priceChildUsd > 0 && (
          <p className="text-xs text-zinc-400">
            Child {formatUsd(priceChildUsd)}
          </p>
        )}
      </div>

      <div className="mt-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Flight date
          </span>
          <input
            type="datetime-local"
            value={date}
            min={minDateValue}
            onChange={(event) => setDate(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-sky-600 focus:outline-none"
          />
        </label>
        <p className="mt-1.5 text-xs text-amber-600">
          Book at least {minAdvanceHours} hours ahead
        </p>
      </div>

      <div className="mt-3">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Passengers
        </span>
        <PassengerFields counts={counts} onChange={setCounts} />
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-4">
        <span className="text-sm font-medium text-zinc-500">Total</span>
        <span className="text-xl font-bold text-zinc-950">
          {formatUsd(total)}
        </span>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"
        >
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleBook}
        disabled={pending}
        className="mt-4 w-full rounded-xl bg-sky-600 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
      >
        {pending ? "Preparing your booking…" : "Select date & time"}
      </button>
      <p className="mt-2 text-center text-[11px] text-zinc-400">
        No payment yet — you&rsquo;ll review the details first.
      </p>
    </aside>
  );
}

/** Format a Date for <input type="datetime-local"> (local, no timezone). */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
