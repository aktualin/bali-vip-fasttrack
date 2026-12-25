"use client";

import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

export interface PassengerCounts {
  adults: number;
  children: number;
  infants: number;
}

interface RowProps {
  label: string;
  hint: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
}

function CounterRow({
  label,
  hint,
  value,
  min = 0,
  max = 20,
  onChange,
}: RowProps) {
  return (
    <div className="flex items-center justify-between gap-2 py-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="flex items-center gap-2">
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
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="rounded-full [&_svg]:size-4"
        >
          <Plus />
        </Button>
      </div>
    </div>
  );
}

export function PassengerFields({
  counts,
  onChange,
}: {
  counts: PassengerCounts;
  onChange: (next: PassengerCounts) => void;
}): ReactNode {
  return (
    <div className="divide-y divide-border/60">
      {/* Labels mirror tondest.com's booking widget. */}
      <CounterRow
        label="Adult"
        hint="min 1 person"
        value={counts.adults}
        min={1}
        onChange={(adults) => onChange({ ...counts, adults })}
      />
      <CounterRow
        label="Child"
        hint="2 - 14 ages"
        value={counts.children}
        onChange={(children) => onChange({ ...counts, children })}
      />
      <CounterRow
        label="Infant"
        hint="under 2 years"
        value={counts.infants}
        onChange={(infants) => onChange({ ...counts, infants })}
      />
    </div>
  );
}

/** tondest.com-style summary: "1 adult, 0 Child, 0 Infant". */
export function passengerSummary(counts: PassengerCounts): string {
  return `${counts.adults} adult, ${counts.children} Child, ${counts.infants} Infant`;
}
