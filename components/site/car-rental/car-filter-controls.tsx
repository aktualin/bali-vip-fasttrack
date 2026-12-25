"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import type { CarSort } from "@/lib/cars";

const SORTS: { value: CarSort; label: string }[] = [
  { value: "recommended", label: "Recommended" },
  { value: "price-asc", label: "Lowest price" },
  { value: "price-desc", label: "Highest price" },
  { value: "seats-desc", label: "Most seats" },
];

/**
 * Results-page sidebar + sort: transmission & seats radios, a max-price
 * slider and the sort select. Every control rewrites the query string so
 * the server renders the filtered list (shareable, cacheable URLs).
 */
export function CarFilterControls({ maxPriceUsd }: { maxPriceUsd: number }) {
  return <CarFilterSidebar maxPriceUsd={maxPriceUsd} />;
}

export function CarSortSelect() {
  const router = useRouter();
  const params = useSearchParams();
  const [sort, setSort] = useState<CarSort>(
    (params.get("sort") as CarSort) || "recommended",
  );

  function patch(changes: Record<string, string | null>) {
    const query = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") query.delete(key);
      else query.set(key, value);
    }
    router.push(`/car-rental?${query.toString()}`);
  }

  return (
    <NativeSelect
      aria-label="Sort results"
      value={sort}
      onChange={(event) => {
        const value = event.target.value as CarSort;
        setSort(value);
        patch({ sort: value === "recommended" ? null : value });
      }}
      className="w-44 [&>select]:cursor-pointer"
    >
      {SORTS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  );
}

function FilterRadio({
  name,
  label,
  checked,
  onSelect,
}: {
  name: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="size-4 accent-primary"
      />
      {label}
    </label>
  );
}

function CarFilterSidebar({ maxPriceUsd }: { maxPriceUsd: number }) {
  const router = useRouter();
  const params = useSearchParams();
  const ceiling = Math.max(50, Math.ceil(maxPriceUsd / 50) * 50);
  const currentMax = Number(params.get("max") ?? 0) || ceiling;
  const [max, setMax] = useState(currentMax);

  function patch(changes: Record<string, string | null>) {
    const query = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") query.delete(key);
      else query.set(key, value);
    }
    router.push(`/car-rental?${query.toString()}`);
  }

  const transmission = params.get("trx") ?? "";
  const seats = params.get("seats") ?? "";

  return (
    <Card className="h-fit gap-0 p-4 lg:sticky lg:top-6">
      <div>
        <h4 className="text-sm font-semibold">Transmission</h4>
        <div className="mt-1.5 space-y-0.5">
          {(
            [
              ["", "All"],
              ["AUTOMATIC", "Automatic"],
              ["MANUAL", "Manual"],
            ] as const
          ).map(([value, label]) => (
            <FilterRadio
              key={value || "all"}
              name="trx"
              label={label}
              checked={transmission === value}
              onSelect={() => patch({ trx: value || null })}
            />
          ))}
        </div>
      </div>

      <div className="mt-5">
        <h4 className="text-sm font-semibold">Seats</h4>
        <div className="mt-1.5 space-y-0.5">
          {(
            [
              ["", "All"],
              ["5", "5 seats or fewer"],
              ["6-7", "6–7 seats"],
              ["8", "8+ seats"],
            ] as const
          ).map(([value, label]) => (
            <FilterRadio
              key={value || "all"}
              name="seats"
              label={label}
              checked={seats === value}
              onSelect={() => patch({ seats: value || null })}
            />
          ))}
        </div>
      </div>

      <div className="mt-5">
        <h4 className="text-sm font-semibold">Max price / day</h4>
        <input
          type="range"
          min={50}
          max={ceiling}
          step={50}
          value={max}
          onChange={(event) => setMax(Number(event.target.value))}
          onMouseUp={() => patch({ max: max >= ceiling ? null : String(max) })}
          onTouchEnd={() => patch({ max: max >= ceiling ? null : String(max) })}
          className="mt-3 w-full accent-primary"
          aria-label="Maximum price per day"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          up to ${max.toFixed(2)}
        </p>
      </div>
    </Card>
  );
}
