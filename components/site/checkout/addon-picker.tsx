"use client";

import { minimumVehicles } from "@/lib/booking-pricing";
import { useState } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";

import type { AddonOption, AddonSelectionItem } from "@/lib/booking-pricing";
import { formatUsd } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RichTextContent } from "@/components/site/rich-text-content";

export function AddonPicker({
  addons,
  passengers,
  selection,
  onChange,
  pending,
}: {
  addons: AddonOption[];
  passengers: number;
  selection: AddonSelectionItem[];
  onChange: (items: AddonSelectionItem[]) => void;
  pending: boolean;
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
    <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
      {[...groups]
        .sort(([a], [b]) => Number(b === firstGroup) - Number(a === firstGroup))
        .map(([name, services], index) => {
          const single = services[0].selectMode === "SINGLE";
          const count = services.filter((row) => quantities.has(row.id)).length;
          return (
            <details
              key={name ?? ""}
              open={index === 0 || count > 0}
              className="group border-b last:border-b-0"
            >
              <summary className="flex cursor-pointer list-none items-center gap-2 border-b bg-muted/60 px-4 py-3.5 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
                <ChevronDown
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                />
                <span className="mr-auto">
                  {name ?? "Other Service"}{" "}
                  <small className="font-medium text-muted-foreground">
                    ({single ? "single" : "multiple"})
                  </small>
                </span>
                {count > 0 && (
                  <Badge
                    variant="secondary"
                    className="rounded-full text-[11px]"
                  >
                    {count} selected
                  </Badge>
                )}
              </summary>
              {services.map((row) => (
                <AddonRow
                  key={row.id}
                  addon={row}
                  quantity={quantities.get(row.id) ?? 0}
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
  passengers,
  quantity,
  onChange,
  disabled,
}: {
  addon: AddonOption;
  passengers: number;
  quantity: number;
  onChange: (value: number) => void;
  disabled: boolean;
}) {
  const needed =
    addon.vehicleCapacity === undefined
      ? 1
      : addon.pricing === "PER_BOOKING"
        ? minimumVehicles(passengers, addon.vehicleCapacity)
        : null;
  const minimum = needed ?? 1;
  const [open, setOpen] = useState(!!addon.vehicleCapacity);
  return (
    <div className="border-b border-border px-4 py-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={!addon.description}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 w-full items-center gap-3 text-left sm:flex-1"
        >
          <span className="mr-auto min-w-0 break-words text-sm font-semibold">
            {addon.name}
            {addon.description && (
              <span className="mt-0.5 block text-xs font-semibold text-primary underline underline-offset-4">
                See Details
              </span>
            )}
          </span>
          <strong className="shrink-0 text-right text-sm">
            {formatUsd(addon.priceUsd)}
            {!!addon.vehicleCapacity && (
              <span className="block text-xs">per vehicle</span>
            )}
            {addon.pricing === "PER_PERSON" && (
              <span className="block text-xs font-medium text-muted-foreground">
                per person
              </span>
            )}
          </strong>
          {addon.description && (
            <span
              aria-hidden
              className="grid size-[30px] shrink-0 place-items-center rounded-lg border border-input text-muted-foreground"
            >
              {open ? (
                <ChevronDown className="size-4 rotate-180" />
              ) : (
                <ChevronDown className="size-4" />
              )}
            </span>
          )}
        </button>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-[13px] font-medium text-muted-foreground sm:ml-3">
          {addon.pricing === "PER_PERSON"
            ? `Qty each (× ${passengers})`
            : needed === null
              ? "Capacity unavailable"
              : addon.vehicleCapacity
                ? `Vehicles (min. ${minimum})`
                : "Qty"}
          {/* Unlimited stepper: no select, no per-addon cap. Zero = unselected. */}
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Decrease quantity for ${addon.name}${addon.pricing === "PER_PERSON" ? " per passenger" : ""}`}
              disabled={disabled || quantity === 0}
              onClick={() => onChange(quantity <= minimum ? 0 : quantity - 1)}
              className="size-8 rounded-lg"
            >
              <Minus aria-hidden />
            </Button>
            <span
              aria-live="polite"
              className="w-9 text-center text-sm font-bold tabular-nums"
            >
              {quantity}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Increase quantity for ${addon.name}${addon.pricing === "PER_PERSON" ? " per passenger" : ""}`}
              disabled={disabled || needed === null}
              onClick={() => onChange(Math.max(minimum, quantity + 1))}
              className="size-8 rounded-lg"
            >
              <Plus aria-hidden />
            </Button>
          </div>
        </div>
      </div>
      {open && (
        <RichTextContent
          as="div"
          value={addon.description}
          className="rich-text mt-3 rounded-lg bg-muted/60 px-4 py-3 text-[13px] text-muted-foreground"
        />
      )}
    </div>
  );
}
