"use client";

import type { ReactNode } from "react";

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
        <p className="text-sm font-medium text-navy-900">{label}</p>
        <p className="text-xs text-zinc-500">{hint}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="flex size-9 items-center justify-center rounded-full border border-blue-100 bg-blue-50/50 text-lg text-blue-600 transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          −
        </button>
        <span className="w-5 text-center text-sm font-semibold tabular-nums">
          {value}
        </span>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="flex size-9 items-center justify-center rounded-full border border-blue-100 bg-blue-50/50 text-lg text-blue-600 transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          +
        </button>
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
    <div className="divide-y divide-zinc-100">
      <CounterRow
        label="Adult"
        hint="At least one adult"
        value={counts.adults}
        min={1}
        onChange={(adults) => onChange({ ...counts, adults })}
      />
      <CounterRow
        label="Child"
        hint="2 – 14 years"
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

export function passengerSummary(counts: PassengerCounts): string {
  const parts = [
    `${counts.adults} ${counts.adults === 1 ? "adult" : "adults"}`,
  ];
  if (counts.children > 0)
    parts.push(
      `${counts.children} ${counts.children === 1 ? "child" : "children"}`,
    );
  if (counts.infants > 0)
    parts.push(
      `${counts.infants} ${counts.infants === 1 ? "infant" : "infants"}`,
    );
  return parts.join(", ");
}
