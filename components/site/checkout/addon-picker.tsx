"use client";

import { useState } from "react";
import type { AddonOption, AddonSelectionItem } from "@/lib/booking-pricing";
import { formatUsd } from "@/lib/format";

export function AddonPicker({
  addons,
  passengers,
  selection,
  onChange,
  pending,
  compact = false,
}: {
  addons: AddonOption[];
  passengers: number;
  selection: AddonSelectionItem[];
  onChange: (items: AddonSelectionItem[]) => void;
  pending: boolean;
  compact?: boolean;
}) {
  const quantities = new Map(
    selection.map((item) => [item.addonId, item.quantity]),
  );
  const groups = new Map<string | null, AddonOption[]>();
  for (const addon of addons) {
    const group = groups.get(addon.groupName) ?? [];
    group.push(addon);
    groups.set(addon.groupName, group);
  }
  // Prioritize transfers even for older packages with lower sort orders on other extras.
  const firstGroup = groups.has("Airport Transfer")
    ? "Airport Transfer"
    : groups.keys().next().value;

  return (
    <div
      className={
        compact
          ? "mt-2 max-h-80 overflow-auto rounded-xl border border-slate-200"
          : "checkout-card overflow-hidden"
      }
    >
      {[...groups]
        .sort(([a], [b]) => Number(b === firstGroup) - Number(a === firstGroup))
        .map(([name, services], index) => {
          const single = services[0].selectMode === "SINGLE";
          const count = services.filter((row) => quantities.has(row.id)).length;
          return (
            <details
              key={name ?? ""}
              open={(!compact && index === 0) || count > 0}
              className="group"
            >
              <summary
                className={`flex cursor-pointer items-center gap-2 border-b border-slate-100 bg-[#f6f8fb] font-bold text-slate-700 ${compact ? "px-3 py-3 text-sm" : "px-4 py-4 text-[15px] sm:px-[22px]"}`}
              >
                <span className="mr-auto">
                  {name ?? "Other Service"}{" "}
                  <small className="font-medium text-slate-500">
                    ({single ? "single" : "multiple"})
                  </small>
                </span>
                {count > 0 && (
                  <small className="rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] text-teal-700">
                    {count} selected
                  </small>
                )}
                <span
                  className="text-xs text-slate-400 group-open:rotate-180"
                  aria-hidden
                >
                  ▼
                </span>
              </summary>
              {services.map((row) => (
                <AddonRow
                  key={row.id}
                  addon={row}
                  quantity={quantities.get(row.id) ?? 0}
                  compact={compact}
                  passengers={passengers}
                  disabled={pending}
                  onChange={(value) => {
                    const next = selection.filter((item) =>
                      single && value > 0
                        ? !services.some(
                            (service) => service.id === item.addonId,
                          )
                        : item.addonId !== row.id,
                    );
                    if (value) next.push({ addonId: row.id, quantity: value });
                    onChange(next);
                  }}
                />
              ))}
            </details>
          );
        })}
    </div>
  );
}

function AddonRow({
  addon,
  compact,
  passengers,
  quantity,
  onChange,
  disabled,
}: {
  addon: AddonOption;
  compact: boolean;
  passengers: number;
  quantity: number;
  onChange: (value: number) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={`border-b border-slate-100 ${compact ? "p-3" : "px-4 py-4 sm:px-[22px]"}`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={!addon.description}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={`flex min-w-0 w-full items-center gap-3 text-left ${compact ? "" : "sm:flex-1"}`}
        >
          <span className="mr-auto min-w-0 break-words text-sm font-bold">
            {addon.name}
            {addon.description && (
              <span className="mt-0.5 block text-xs font-semibold text-cyan-700">
                See Details
              </span>
            )}
          </span>
          <strong className="shrink-0 text-right text-sm text-[#152251]">
            {formatUsd(addon.priceUsd)}
            {addon.pricing === "PER_PERSON" && (
              <span className="block text-xs font-medium text-slate-600">
                per person
              </span>
            )}
          </strong>
          {addon.description && (
            <span
              aria-hidden
              className="grid size-[30px] shrink-0 place-items-center rounded-lg border border-slate-200 text-xs text-slate-500"
            >
              {open ? "▲" : "▼"}
            </span>
          )}
        </button>
        <div
          className={`ml-auto flex flex-wrap items-center gap-2 text-[13px] font-semibold text-slate-500 ${compact ? "" : "sm:ml-3"}`}
        >
          {addon.pricing === "PER_PERSON"
            ? `Qty each (× ${passengers})`
            : "Qty"}
          {/* Unlimited stepper: no select, no per-addon cap. Zero = unselected. */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={`Decrease quantity for ${addon.name}${addon.pricing === "PER_PERSON" ? " per passenger" : ""}`}
              disabled={disabled || quantity === 0}
              onClick={() => onChange(Math.max(0, quantity - 1))}
              className="grid size-[30px] place-items-center rounded-lg border border-slate-300 bg-white text-base leading-none text-slate-600 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span aria-hidden>−</span>
            </button>
            <span
              aria-live="polite"
              className="w-9 text-center text-sm font-bold text-[#152251]"
            >
              {quantity}
            </span>
            <button
              type="button"
              aria-label={`Increase quantity for ${addon.name}${addon.pricing === "PER_PERSON" ? " per passenger" : ""}`}
              disabled={disabled}
              onClick={() => onChange(quantity + 1)}
              className="grid size-[30px] place-items-center rounded-lg border border-slate-300 bg-white text-base leading-none text-slate-600 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span aria-hidden>+</span>
            </button>
          </div>
        </div>
      </div>
      {open && (
        <p className="mt-3 rounded-lg bg-slate-50 px-4 py-3 text-[13px] text-slate-600">
          {addon.description}
        </p>
      )}
    </div>
  );
}
