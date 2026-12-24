"use client";

import { useState, useTransition } from "react";

import {
  saveAddonSelection,
  type AddonSelectionItem,
} from "@/app/(site)/booking/[code]/actions";
import { formatUsd } from "@/lib/format";

export interface AddonOptionDTO {
  id: string;
  name: string;
  description: string | null;
  priceUsd: number;
  groupName: string | null;
  maxQuantity: number;
}

export interface CheckoutSummaryDTO {
  productName: string;
  airportLabel: string;
  dateTimeLabel: string;
  passengerLabel: string;
  /** Caption above passengerLabel; defaults to "Passenger:" (rentals use "Rental :"). */
  passengerCaption?: string;
  /** Passenger portion of the price (tondest's "Sub Total"). */
  subtotalUsd: number;
}

/**
 * Checkout step 1 — "Additional Service" (tondest-style): optional add-ons
 * in collapsible groups, each with a "See Details" toggle and a Qty
 * dropdown. The sidebar Sub Total/Total updates live; the server re-prices
 * authoritatively on Continue.
 */
export function AddonsStep({
  bookingCode,
  addons,
  initialQuantities,
  summary,
}: {
  bookingCode: string;
  addons: AddonOptionDTO[];
  initialQuantities: Record<string, number>;
  summary: CheckoutSummaryDTO;
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>(
    initialQuantities,
  );
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [detailsOpen, setDetailsOpen] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Group add-ons by groupName, preserving the catalog order (sortOrder).
  const groups: { name: string | null; items: AddonOptionDTO[] }[] = [];
  for (const addon of addons) {
    const last = groups[groups.length - 1];
    if (last && last.name === addon.groupName) last.items.push(addon);
    else groups.push({ name: addon.groupName, items: [addon] });
  }

  const addonsTotal = addons.reduce(
    (sum, addon) => sum + (quantities[addon.id] ?? 0) * addon.priceUsd,
    0,
  );
  const total = summary.subtotalUsd + addonsTotal;

  function setQty(id: string, quantity: number) {
    setQuantities((current) => ({ ...current, [id]: quantity }));
  }

  function toggleGroup(name: string) {
    setOpenGroups((current) => ({ ...current, [name]: !current[name] }));
  }

  function continueToBookingForm() {
    setError(null);
    const items: AddonSelectionItem[] = addons
      .filter((addon) => (quantities[addon.id] ?? 0) > 0)
      .map((addon) => ({
        addonId: addon.id,
        quantity: quantities[addon.id],
      }));
    startTransition(async () => {
      const result = await saveAddonSelection(bookingCode, items);
      // On success the action calls refresh(); we only get here on error.
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0">
        <section className="form-panel">
          <h2 className="font-display text-xl font-semibold text-navy-900">
            Additional Service
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Add complementary services to your trip (optional).
          </p>

          <div className="mt-5 space-y-4">
            {groups.map((group, groupIndex) => {
              // Ungrouped add-ons render without a collapsible header.
              if (!group.name) {
                return group.items.map((addon) => (
                  <AddonRow
                    key={addon.id}
                    addon={addon}
                    quantity={quantities[addon.id] ?? 0}
                    detailsOpen={!!detailsOpen[addon.id]}
                    onToggleDetails={() =>
                      setDetailsOpen((current) => ({
                        ...current,
                        [addon.id]: !current[addon.id],
                      }))
                    }
                    onQtyChange={(quantity) => setQty(addon.id, quantity)}
                  />
                ));
              }
              const open = openGroups[group.name] ?? true;
              return (
                <div
                  key={`${group.name}-${groupIndex}`}
                  className="overflow-hidden rounded-2xl border border-ivory-200"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => toggleGroup(group.name!)}
                    className="flex w-full items-center justify-between bg-slate-50 px-4 py-3 text-left text-sm font-semibold text-navy-900 transition hover:bg-slate-100"
                  >
                    <span>
                      {group.name}
                      <span className="ml-1 font-normal text-slate-500">
                        (multiple)
                      </span>
                    </span>
                    <span aria-hidden>{open ? "▲" : "▼"}</span>
                  </button>
                  {open && (
                    <div className="divide-y divide-ivory-200 bg-white">
                      {group.items.map((addon) => (
                        <AddonRow
                          key={addon.id}
                          addon={addon}
                          quantity={quantities[addon.id] ?? 0}
                          detailsOpen={!!detailsOpen[addon.id]}
                          onToggleDetails={() =>
                            setDetailsOpen((current) => ({
                              ...current,
                              [addon.id]: !current[addon.id],
                            }))
                          }
                          onQtyChange={(quantity) => setQty(addon.id, quantity)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={continueToBookingForm}
            disabled={pending}
            className="primary-action mt-6 w-full sm:w-auto"
          >
            {pending ? "Saving…" : "Continue"}
          </button>
        </section>
      </div>

      {/* Live Service Details sidebar (tondest-style Sub Total / Total). */}
      <aside className="form-panel h-fit lg:sticky lg:top-6">
        <h2 className="text-lg font-semibold text-navy-900">
          Service Details
        </h2>
        <p className="mt-4 border-t border-slate-100 pt-4 text-sm font-semibold text-navy-900">
          {summary.productName}
        </p>
        <p className="mt-1 text-sm text-slate-600">📍 {summary.airportLabel}</p>
        <p className="mt-1 text-sm text-slate-600">{summary.dateTimeLabel}</p>
        <p className="mt-3 text-sm text-slate-600">
          {summary.passengerCaption ?? "Passenger:"}
        </p>
        <p className="text-sm font-medium text-navy-900">
          {summary.passengerLabel}
        </p>
        {addons
          .filter((addon) => (quantities[addon.id] ?? 0) > 0)
          .map((addon) => (
            <div
              key={addon.id}
              className="mt-3 flex justify-between gap-3 border-t border-slate-100 pt-3 text-sm"
            >
              <span className="text-slate-600">
                {addon.name}
                <span className="block text-[11px] text-slate-500">
                  {formatUsd(addon.priceUsd)} × {quantities[addon.id]}
                </span>
              </span>
              <span className="font-medium text-navy-900">
                {formatUsd(addon.priceUsd * quantities[addon.id])}
              </span>
            </div>
          ))}
        <dl className="mt-4 space-y-2 border-t border-ivory-200 pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Sub Total</dt>
            <dd className="font-medium text-navy-900">
              {formatUsd(summary.subtotalUsd)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="font-medium text-slate-600">Total</dt>
            <dd className="font-display text-lg font-semibold text-blue-600">
              {formatUsd(total)}
            </dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}

function AddonRow({
  addon,
  quantity,
  detailsOpen,
  onToggleDetails,
  onQtyChange,
}: {
  addon: AddonOptionDTO;
  quantity: number;
  detailsOpen: boolean;
  onToggleDetails: () => void;
  onQtyChange: (quantity: number) => void;
}) {
  return (
    <div className="px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-navy-900">{addon.name}</p>
          {addon.description && (
            <button
              type="button"
              onClick={onToggleDetails}
              aria-expanded={detailsOpen}
              className="mt-0.5 text-xs font-semibold text-blue-600 hover:underline"
            >
              See Details
            </button>
          )}
          {detailsOpen && addon.description && (
            <p className="mt-2 text-xs leading-5 text-slate-600">
              {addon.description}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-blue-600">
            {formatUsd(addon.priceUsd)}
          </span>
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            Qty :
            <select
              value={quantity}
              onChange={(event) => onQtyChange(Number(event.target.value))}
              className="field h-9 w-16 py-0 text-sm"
              aria-label={`Quantity for ${addon.name}`}
            >
              {Array.from({ length: addon.maxQuantity + 1 }, (_, index) => (
                <option key={index} value={index}>
                  {index}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
