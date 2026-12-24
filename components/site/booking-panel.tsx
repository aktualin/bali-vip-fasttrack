"use client";

import { useState, useSyncExternalStore, useTransition } from "react";

import { createBooking } from "@/app/(site)/airport/actions";
import type { Category } from "@/lib/generated/prisma/enums";
import {
  passengerCount,
  priceAddons,
  serviceCents,
  type AddonOption,
  type AddonSelectionItem,
} from "@/lib/booking-pricing";
import { AddonPicker } from "./checkout/addon-picker";
import { formatUsd } from "@/lib/format";

import { PassengerFields, type PassengerCounts } from "./passenger-counter";

interface BookingPanelProps {
  category: Category;
  capacity?: number;
  addons: AddonOption[];
  testRates: boolean;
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
  category,
  capacity,
  addons,
  testRates,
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

  const [selection, setSelection] = useState<AddonSelectionItem[]>([]);
  const rental = category === "CAR_RENTAL";
  const passengers = passengerCount(counts);
  const overCapacity = capacity !== undefined && passengers > capacity;
  const baseCents = serviceCents(
    category,
    { priceAdultUsd, priceChildUsd, priceInfantUsd },
    counts,
  );
  const extras = priceAddons(addons, selection, passengers);
  const total = (baseCents + ("cents" in extras ? extras.cents : 0)) / 100;
  const dateLabel =
    category === "AIRPORT_SERVICE"
      ? "Flight"
      : category === "ACTIVITY"
        ? "Activity"
        : "Pickup";

  // Current time must not be read during render (cacheComponents prerender).
  // useSyncExternalStore keeps Date.now() client-only: the static shell gets
  // no `min` constraint, the hydrated client gets the real one. The server
  // action re-validates authoritatively. Minute-granularity snapshot is
  // stable across renders.
  const minDateValue = useSyncExternalStore(
    noopSubscribe,
    () =>
      toLocalInputValue(
        new Date(Date.now() + minAdvanceHours * 60 * 60 * 1000),
      ),
    () => undefined,
  );
  const dateTooSoon =
    minDateValue !== undefined && date !== "" && date < minDateValue;

  function handleBook() {
    setError(null);
    if (!date) {
      setError("Please select the service date & time.");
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
        addons: selection,
      });
      // On success the action redirects; we only get here on error.
      if (result?.error) setError(result.error);
    });
  }

  return (
    <aside className="form-panel h-fit min-w-0 lg:sticky lg:top-6">
      {testRates && (
        <p className="mb-4 text-xs font-medium text-amber-800">
          Test rates · Local preview only
        </p>
      )}
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-sm text-slate-500">Starting from</p>
          <p className="font-display text-2xl font-semibold text-navy-900">
            {formatUsd(priceAdultUsd)}
            <span className="font-sans text-sm font-normal text-slate-500">
              {" "}
              / {rental ? "car" : "adult"}
            </span>
          </p>
        </div>
        {!rental && priceChildUsd > 0 && (
          <p className="text-xs text-slate-500">
            Child {formatUsd(priceChildUsd)}
          </p>
        )}
      </div>

      <div className="mt-4">
        <label className="block">
          <span className="field-label">{dateLabel} date & time (Bali)</span>
          <input
            type="datetime-local"
            value={date}
            min={minDateValue}
            onChange={(event) => setDate(event.target.value)}
            className="field"
          />
        </label>
        <p className="mt-2 text-xs text-slate-500">
          Book at least {minAdvanceHours} hours ahead
        </p>
      </div>

      <div className="mt-6">
        <span className="field-label">Passengers</span>
        <PassengerFields counts={counts} onChange={setCounts} />
        {overCapacity && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            This car accommodates up to {capacity} guests.
          </p>
        )}
      </div>

      {addons.length > 0 && (
        <section className="mt-4 border-t border-ivory-200 pt-4">
          <div className="flex items-center justify-between gap-3 text-sm">
            <h2 className="font-semibold">
              Add-ons{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </h2>
            {selection.length > 0 && (
              <button
                className="text-xs font-semibold text-blue-600"
                type="button"
                onClick={() => setSelection([])}
                disabled={pending}
              >
                Clear all
              </button>
            )}
          </div>
          <AddonPicker
            addons={addons}
            passengers={passengers}
            selection={selection}
            pending={pending}
            onChange={(items) => {
              setSelection(items);
              setError(null);
            }}
            compact
          />
          {"error" in extras && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {extras.error}
            </p>
          )}
          {"cents" in extras && selection.length > 0 && (
            <dl className="mt-3 space-y-2 text-sm text-slate-600">
              <div className="flex justify-between">
                <dt>Service</dt>
                <dd>{formatUsd(baseCents / 100)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Add-ons ({selection.length})</dt>
                <dd>{formatUsd(extras.cents / 100)}</dd>
              </div>
            </dl>
          )}
        </section>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-ivory-200 pt-4">
        <span className="text-sm font-medium text-slate-600">Total</span>
        <span
          aria-live="polite"
          className="font-display text-xl font-semibold text-blue-600"
        >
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

      {/* tondest-style: the CTA reads "Select date & time" (disabled) until a
          date is chosen, then "Book Now". */}
      <button
        type="button"
        onClick={handleBook}
        disabled={pending || !date || overCapacity || "error" in extras}
        className="primary-action mt-5 w-full disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending
          ? "Preparing your booking…"
          : date
            ? "Book Now"
            : "Select date & time"}
      </button>
      <p className="mt-2 text-center text-xs text-slate-500">
        No payment yet — you&rsquo;ll review the details first.
      </p>
    </aside>
  );
}

/** Airport time for DPS, independent of the visitor’s location. */
function toLocalInputValue(date: Date): string {
  return new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 16);
}
