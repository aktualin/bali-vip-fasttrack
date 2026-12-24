"use client";

import { useState, useSyncExternalStore, useTransition } from "react";

import { createBooking } from "@/app/(site)/airport/actions";
import { formatUsd } from "@/lib/format";

import { PassengerFields, type PassengerCounts } from "./passenger-counter";

export interface BookingPanelAddon {
  id: string;
  name: string;
  description: string | null;
  priceUsd: number;
  pricing: "PER_BOOKING" | "PER_PERSON";
}

interface BookingPanelProps {
  testRates: boolean;
  productId: string;
  priceAdultUsd: number;
  priceChildUsd: number;
  priceInfantUsd: number;
  minAdvanceHours: number;
  addons?: BookingPanelAddon[];
  defaults?: {
    date?: string;
    adults?: number;
    children?: number;
    infants?: number;
  };
}

const noopSubscribe = () => () => {};

export function BookingPanel({
  testRates,
  productId,
  priceAdultUsd,
  priceChildUsd,
  priceInfantUsd,
  minAdvanceHours,
  addons = [],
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
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const passengerCount = counts.adults + counts.children + counts.infants;
  const selectedAddons = addons.filter((addon) => addonIds.includes(addon.id));

  const total =
    counts.adults * priceAdultUsd +
    counts.children * priceChildUsd +
    counts.infants * priceInfantUsd +
    selectedAddons.reduce(
      (sum, addon) =>
        sum +
        addon.priceUsd * (addon.pricing === "PER_PERSON" ? passengerCount : 1),
      0,
    );

  function toggleAddon(id: string) {
    setAddonIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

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
        addonIds,
      });
      // On success the action redirects; we only get here on error.
      if (result?.error) setError(result.error);
    });
  }

  return (
    <aside className="form-panel h-fit lg:sticky lg:top-6">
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
              / adult
            </span>
          </p>
        </div>
        {priceChildUsd > 0 && (
          <p className="text-xs text-slate-500">
            Child {formatUsd(priceChildUsd)}
          </p>
        )}
      </div>

      <div className="mt-4">
        <label className="block">
          <span className="field-label">Flight date & time (Bali)</span>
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
      </div>

      {addons.length > 0 && (
        <fieldset className="mt-4">
          <legend className="field-label">Add-ons (optional)</legend>
          <div className="space-y-2">
            {addons.map((addon) => {
              const checked = addonIds.includes(addon.id);
              return (
                <label
                  key={addon.id}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                    checked
                      ? "border-blue-400 bg-blue-100/40"
                      : "border-ivory-200 hover:border-blue-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAddon(addon.id)}
                    className="mt-0.5 h-4 w-4 accent-blue-600"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-navy-900">
                        {addon.name}
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-blue-600">
                        +{formatUsd(addon.priceUsd)}
                      </span>
                    </span>
                    {addon.description && (
                      <span className="mt-0.5 block text-xs leading-5 text-slate-600">
                        {addon.description}
                      </span>
                    )}
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {addon.pricing === "PER_PERSON"
                        ? "per passenger"
                        : "per booking"}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-ivory-200 pt-4">
        <span className="text-sm font-medium text-slate-600">Total</span>
        <span className="font-display text-xl font-semibold text-blue-600">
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
        className="primary-action mt-5 w-full"
      >
        {pending ? "Preparing your booking…" : "Continue to booking"}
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
