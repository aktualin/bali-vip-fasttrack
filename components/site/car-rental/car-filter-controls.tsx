"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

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
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <span className="sr-only">Sort results</span>
      <select
        value={sort}
        onChange={(event) => {
          const value = event.target.value as CarSort;
          setSort(value);
          patch({ sort: value === "recommended" ? null : value });
        }}
        className="field h-10 w-44"
      >
        {SORTS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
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
    <aside className="form-panel space-y-5 h-fit lg:sticky lg:top-6">
        <div>
          <h4 className="text-sm font-semibold text-navy-900">Transmission</h4>
          <div className="mt-2 space-y-1.5">
            {(
              [
                ["", "All"],
                ["AUTOMATIC", "Automatic"],
                ["MANUAL", "Manual"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value || "all"}
                className="flex cursor-pointer items-center gap-2 text-sm text-navy-900/80"
              >
                <input
                  type="radio"
                  name="trx"
                  checked={transmission === value}
                  onChange={() => patch({ trx: value || null })}
                  className="h-4 w-4 accent-blue-600"
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-navy-900">Seats</h4>
          <div className="mt-2 space-y-1.5">
            {(
              [
                ["", "All"],
                ["5", "5 seats or fewer"],
                ["6-7", "6–7 seats"],
                ["8", "8+ seats"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value || "all"}
                className="flex cursor-pointer items-center gap-2 text-sm text-navy-900/80"
              >
                <input
                  type="radio"
                  name="seats"
                  checked={seats === value}
                  onChange={() => patch({ seats: value || null })}
                  className="h-4 w-4 accent-blue-600"
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-navy-900">
            Max price / day
          </h4>
          <input
            type="range"
            min={50}
            max={ceiling}
            step={50}
            value={max}
            onChange={(event) => setMax(Number(event.target.value))}
            onMouseUp={() => patch({ max: max >= ceiling ? null : String(max) })}
            onTouchEnd={() => patch({ max: max >= ceiling ? null : String(max) })}
            className="mt-2 w-full accent-blue-600"
            aria-label="Maximum price per day"
          />
          <p className="mt-1 text-xs text-slate-500">up to ${max.toFixed(2)}</p>
        </div>
    </aside>
  );
}
