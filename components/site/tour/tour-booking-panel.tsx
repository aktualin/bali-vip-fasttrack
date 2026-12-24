"use client";

import { useState, useSyncExternalStore, useTransition } from "react";

import { createTourBooking } from "@/app/(site)/tour-package/actions";
import { formatUsd } from "@/lib/format";
import type { TourPriceTierDto } from "@/lib/tour-catalog";

interface TourBookingPanelProps {
  productId: string;
  priceAdultUsd: number;
  priceChildUsd: number;
  /** Group-size tiers (per-pax price by total party size); empty = flat. */
  tiers: TourPriceTierDto[];
  minAdvanceHours: number;
}

const noopSubscribe = () => () => {};

function tierForPax(tiers: TourPriceTierDto[], pax: number): number | null {
  if (!tiers.length) return null;
  const exact = tiers.find((tier) => tier.pax === pax);
  if (exact) return exact.pricePerPaxUsd;
  const sorted = [...tiers].sort((a, b) => a.pax - b.pax);
  if (pax < sorted[0].pax) return sorted[0].pricePerPaxUsd;
  return sorted[sorted.length - 1].pricePerPaxUsd;
}

/**
 * Tondest-style tour sidebar: departure date, Adult/Child counters (default
 * 2 adults like tondest), optional "price by group size" table and a total.
 * The displayed total is advisory — createTourBooking re-prices server-side.
 */
export function TourBookingPanel({
  productId,
  priceAdultUsd,
  priceChildUsd,
  tiers,
  minAdvanceHours,
}: TourBookingPanelProps) {
  const [pending, startTransition] = useTransition();
  const [date, setDate] = useState("");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const pax = adults + children;
  const tierPrice = tierForPax(tiers, pax);
  const adultUnit = tierPrice ?? priceAdultUsd;
  const childUnit = tierPrice ?? priceChildUsd;
  const total = adults * adultUnit + children * childUnit;
  const minDays = Math.ceil(minAdvanceHours / 24);

  // Day-granularity "book at least N days ahead" minimum. Current time must
  // not be read during prerender (cacheComponents), so the snapshot is
  // client-only; the server action re-validates authoritatively.
  const minDateValue = useSyncExternalStore(
    noopSubscribe,
    () => toDateInputValue(new Date(Date.now() + minAdvanceHours * 3600_000)),
    () => undefined,
  );
  const dateTooSoon =
    minDateValue !== undefined && date !== "" && date < minDateValue;

  function handleContinue() {
    setError(null);
    if (!date) {
      setError("Please select a departure date.");
      return;
    }
    if (dateTooSoon) {
      setError(`Book min. ${minDays} days before the date.`);
      return;
    }
    startTransition(async () => {
      const result = await createTourBooking({ productId, date, adults, children });
      // On success the action redirects; we only get here on error.
      if (result?.error) setError(result.error);
    });
  }

  return (
    <aside className="form-panel h-fit lg:sticky lg:top-6">
      {tiers.length ? (
        <div>
          <p className="text-sm text-slate-500">price for {pax} pax</p>
          <p className="font-display text-2xl font-semibold text-navy-900">
            {formatUsd(adultUnit)}
            <span className="font-sans text-sm font-normal text-slate-500">
              {" "}
              / person · cheaper in larger groups
            </span>
          </p>
          <details className="mt-2 rounded-md border border-ivory-200 bg-ivory-50 px-3 py-2 text-sm">
            <summary className="cursor-pointer font-medium text-navy-900">
              Price by group size
            </summary>
            <ul className="mt-2 space-y-1">
              {tiers.map((tier) => (
                <li key={tier.pax} className="flex justify-between">
                  <span>{tier.pax} pax</span>
                  <span className="font-medium text-navy-900">
                    {formatUsd(tier.pricePerPaxUsd)} /pax
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </div>
      ) : (
        <div>
          <p className="text-sm text-slate-500">from</p>
          <p className="font-display text-2xl font-semibold text-navy-900">
            {formatUsd(priceAdultUsd)}
            <span className="font-sans text-sm font-normal text-slate-500">
              {" "}
              / person
            </span>
          </p>
        </div>
      )}

      <div className="mt-4">
        <label className="block">
          <span className="field-label">Select departure date</span>
          <input
            type="date"
            value={date}
            min={minDateValue}
            onChange={(event) => setDate(event.target.value)}
            className="field"
          />
        </label>
        <p className="mt-2 text-xs font-semibold text-slate-600">
          Book min. {minDays} days before the date.
        </p>
      </div>

      <div className="mt-5 space-y-3">
        <CounterRow
          label="Adult"
          hint="age >12 yrs"
          unit={adultUnit}
          value={adults}
          min={1}
          onChange={setAdults}
        />
        <CounterRow
          label="Child"
          hint="age 2–11 yrs"
          unit={childUnit}
          value={children}
          min={0}
          onChange={setChildren}
        />
      </div>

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
        onClick={handleContinue}
        disabled={pending || !date || dateTooSoon}
        className="primary-action mt-5 w-full disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Preparing your booking…" : "Continue"}
      </button>
      <p className="mt-2 text-center text-xs text-slate-500">
        No payment yet — you&rsquo;ll review the details first.
      </p>
    </aside>
  );
}

function CounterRow({
  label,
  hint,
  unit,
  value,
  min,
  onChange,
}: {
  label: string;
  hint: string;
  unit: number;
  value: number;
  min: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-navy-900">{label}</p>
        <p className="text-xs text-slate-500">
          {hint} · {formatUsd(unit)}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="h-8 w-8 rounded-full border border-ivory-200 text-lg leading-none disabled:opacity-40"
        >
          −
        </button>
        <span className="w-5 text-center text-sm font-semibold">{value}</span>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= 15}
          onClick={() => onChange(Math.min(15, value + 1))}
          className="h-8 w-8 rounded-full border border-ivory-200 text-lg leading-none disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  );
}

function toDateInputValue(date: Date): string {
  // Local calendar day (visitor timezone is fine for a day-granularity min).
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}
