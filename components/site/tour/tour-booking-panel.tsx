"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Minus, Plus } from "lucide-react";

import { createTourBooking } from "@/app/(site)/tour-package/actions";
import { formatUsd } from "@/lib/format";
import type { TourPriceTierDto } from "@/lib/tour-catalog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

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
    <Card className="h-fit gap-0 py-0 lg:sticky lg:top-6">
      <CardContent className="p-5">
        {tiers.length ? (
          <div>
            <p className="text-xs text-muted-foreground">price for {pax} pax</p>
            <p className="text-2xl font-bold tracking-tight tabular-nums">
              {formatUsd(adultUnit)}
              <span className="text-sm font-normal text-muted-foreground">
                {" "}
                / person · cheaper in larger groups
              </span>
            </p>
            {/* The full tier ladder is reference material — collapsed by
                default so the sidebar stays short (accordion, not Card). */}
            <Accordion
              type="single"
              collapsible
              className="mt-3 rounded-xl bg-muted/40 px-3 ring-1 ring-foreground/10"
            >
              <AccordionItem value="tiers" className="border-b-0">
                <AccordionTrigger className="py-2 text-sm font-medium">
                  Price by group size
                </AccordionTrigger>
                <AccordionContent>
                  <ul className="pb-1 text-sm">
                    {tiers.map((tier) => (
                      <li
                        key={tier.pax}
                        className="flex justify-between py-1 tabular-nums"
                      >
                        <span className="text-muted-foreground">
                          {tier.pax} pax
                        </span>
                        <span className="font-medium">
                          {formatUsd(tier.pricePerPaxUsd)}{" "}
                          <span className="text-xs font-normal text-muted-foreground">
                            /pax
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        ) : (
          <div>
            <p className="text-xs text-muted-foreground">from</p>
            <p className="text-2xl font-bold tracking-tight tabular-nums">
              {formatUsd(priceAdultUsd)}
              <span className="text-sm font-normal text-muted-foreground">
                {" "}
                / person
              </span>
            </p>
          </div>
        )}

        <div className="mt-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Select departure date
            </span>
            {/* Native date input on purpose: value format feeds the
                naive-UTC booking columns (CLAUDE.md). */}
            <Input
              type="date"
              value={date}
              min={minDateValue}
              onChange={(event) => setDate(event.target.value)}
              className="h-10 text-sm"
            />
          </label>
          <p className="mt-2 text-xs font-semibold text-muted-foreground">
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

        <div className="mt-4 flex items-center justify-between border-t pt-4">
          <span className="text-sm font-medium text-muted-foreground">
            Total
          </span>
          <span className="text-xl font-bold tracking-tight text-primary tabular-nums">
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

        <Button
          type="button"
          onClick={handleContinue}
          disabled={pending || !date || dateTooSoon}
          className="mt-5 h-11 w-full text-sm"
        >
          {pending ? "Preparing your booking…" : "Continue"}
        </Button>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          No payment yet — you&rsquo;ll review the details first.
        </p>
      </CardContent>
    </Card>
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
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {hint} · {formatUsd(unit)}
        </p>
      </div>
      <div className="flex items-center gap-2.5">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="rounded-full [&_svg]:size-4"
        >
          <Minus />
        </Button>
        <span className="w-6 text-center text-sm font-semibold tabular-nums">
          {value}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label={`Increase ${label}`}
          disabled={value >= 15}
          onClick={() => onChange(Math.min(15, value + 1))}
          className="rounded-full [&_svg]:size-4"
        >
          <Plus />
        </Button>
      </div>
    </div>
  );
}

function toDateInputValue(date: Date): string {
  // Local calendar day (visitor timezone is fine for a day-granularity min).
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}
