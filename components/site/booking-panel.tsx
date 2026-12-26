"use client";

import { parseBaliTime, withinBookingWindow } from "@/lib/arrival-services";
import { useState, useSyncExternalStore, useTransition } from "react";

import { createBooking } from "@/app/(site)/airport/actions";
import type { Category } from "@/lib/generated/prisma/enums";
import {
  passengerCount,
  passengerError,
  serviceCents,
} from "@/lib/booking-pricing";
import { formatUsd } from "@/lib/format";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PassengerFields, type PassengerCounts } from "./passenger-counter";

interface BookingPanelProps {
  arrival?: boolean;
  category: Category;
  capacity?: number;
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

/**
 * Product-page booking sidebar: date/time + passengers only, then "Book Now"
 * creates the base-price booking. Add-ons are deliberately NOT offered here —
 * guests pick them on checkout step 1 ("Additional Service"), the same place
 * they can review and change them later.
 */
export function BookingPanel({
  category,
  arrival,
  capacity,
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

  const rental = category === "CAR_RENTAL";
  const passengers = passengerCount(counts);
  const overCapacity = capacity !== undefined && passengers > capacity;
  const baseCents = serviceCents(
    category,
    { priceAdultUsd, priceChildUsd, priceInfantUsd },
    counts,
  );
  const total = baseCents / 100;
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
    if (pending) return;
    const invalidPassengers = passengerError(counts);
    if (invalidPassengers) {
      setError(invalidPassengers);
      return;
    }
    setError(null);
    const selected = parseBaliTime(date);
    if (!selected) {
      setError("Please select the service date & time.");
      return;
    }
    if (dateTooSoon || !withinBookingWindow(selected, minAdvanceHours)) {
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
    <Card className="h-fit min-w-0 gap-0 py-0 lg:sticky lg:top-6">
      <CardContent className="p-5">
        {testRates && (
          <p className="mb-4 rounded-md bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-800">
            Test rates · Local preview only
          </p>
        )}
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Starting from</p>
            <p className="text-2xl font-bold tracking-tight tabular-nums">
              {formatUsd(priceAdultUsd)}
              <span className="text-sm font-normal text-muted-foreground">
                {" "}
                / {rental ? "car" : "adult"}
              </span>
            </p>
          </div>
          {!rental && priceChildUsd > 0 && (
            <p className="text-xs text-muted-foreground">
              Child {formatUsd(priceChildUsd)}
            </p>
          )}
        </div>

        <div className="mt-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              {arrival
                ? "Scheduled Arrival Date & Time"
                : `${dateLabel} date & time (Bali)`}
            </span>
            {/* Native datetime-local on purpose: value format feeds the
                naive-UTC booking columns (CLAUDE.md). Do not swap for a
                Radix date picker. */}
            <Input
              type="datetime-local"
              value={date}
              min={minDateValue}
              onChange={(event) => {
                setDate(event.target.value);
                setError(null);
              }}
              className="h-10 text-sm [appearance:auto]"
            />
          </label>
          <p className="mt-2 text-xs text-muted-foreground">
            {arrival && (
              <span className="block">Bali Local Time (WITA / UTC+8)</span>
            )}
            Book at least {minAdvanceHours} hours ahead
          </p>
        </div>

        <div className="mt-5">
          <span className="mb-1 block text-sm font-medium">Passengers</span>
          <PassengerFields
            counts={counts}
            onChange={(next) => {
              setCounts(next);
              setError(null);
            }}
          />
          {overCapacity && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              This car accommodates up to {capacity} guests.
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t pt-4">
          <span className="text-sm font-medium text-muted-foreground">
            Total
          </span>
          <span
            aria-live="polite"
            className="text-xl font-bold tracking-tight text-primary tabular-nums"
          >
            {formatUsd(total)}
          </span>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {/* tondest-style: the CTA reads "Select date & time" (disabled) until a
            date is chosen, then "Book Now". */}
        <Button
          type="button"
          onClick={handleBook}
          disabled={pending || !date || overCapacity}
          className="mt-5 h-11 w-full text-sm"
        >
          {pending
            ? "Preparing your booking…"
            : date
              ? "Book Now"
              : "Select date & time"}
        </Button>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          No payment yet — you&rsquo;ll review the details first.
        </p>
      </CardContent>
    </Card>
  );
}

/** Airport time for DPS, independent of the visitor’s location. */
function toLocalInputValue(date: Date): string {
  return new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 16);
}
