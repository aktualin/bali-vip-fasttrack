import type {
  AddonPricing,
  AddonSelectMode,
  Category,
} from "./generated/prisma/enums";

export interface PassengerCounts {
  adults: number;
  children: number;
  infants: number;
}

type Money = number | { toString(): string };

export interface Rates {
  priceAdultUsd: Money;
  priceChildUsd: Money;
  priceInfantUsd: Money;
}

export interface AddonOption {
  vehicleCapacity?: number | null;
  id: string;
  name: string;
  description: string | null;
  groupName: string | null;
  selectMode: AddonSelectMode;
  pricing: AddonPricing;
  priceUsd: number;
}

/** Quantities in requests are chosen quantities, before the passenger multiplier. */
export interface AddonSelectionItem {
  addonId: string;
  quantity: number;
}

export interface AddonCharge {
  name: string;
  pricing: AddonPricing;
  unitPriceUsd: Money;
  /** Billable units. A per-person line already includes all passengers. */
  quantity: number;
}

interface PricedAddon extends AddonCharge {
  addonId: string;
  groupName: string | null;
  unitPriceUsd: number;
}

export function passengerCount(counts: PassengerCounts) {
  return counts.adults + counts.children + counts.infants;
}

export function passengerError({ adults, children, infants }: PassengerCounts) {
  if (!Number.isInteger(adults) || adults < 1)
    return "Please select at least one adult.";
  if (
    ![adults, children, infants].every(
      (value) => Number.isInteger(value) && value >= 0 && value <= 50,
    )
  )
    return "Please check the passenger counts.";
  if (infants > adults) return "Each infant must be accompanied by an adult.";
  return null;
}

export function minimumVehicles(passengers: number, capacity: number | null) {
  if (
    !Number.isSafeInteger(passengers) ||
    passengers < 1 ||
    !capacity ||
    !Number.isSafeInteger(capacity) ||
    capacity < 1
  )
    return null;
  return Math.ceil(passengers / capacity);
}

export function usdCents(usd: Money) {
  return Math.round(Number(usd) * 100);
}

export function serviceCents(
  category: Category,
  rates: Rates,
  counts: PassengerCounts,
) {
  // A rental is one car. Headcount still matters for per-person extras.
  if (category === "CAR_RENTAL") return usdCents(rates.priceAdultUsd);
  return (
    counts.adults * usdCents(rates.priceAdultUsd) +
    counts.children * usdCents(rates.priceChildUsd) +
    counts.infants * usdCents(rates.priceInfantUsd)
  );
}

export function lineCents(line: AddonCharge) {
  return line.quantity * usdCents(line.unitPriceUsd);
}

export function addonCents(lines: AddonCharge[]) {
  return lines.reduce((total, line) => total + lineCents(line), 0);
}

// The server always supplies options fetched for the current product, filtered
// to active rows. Clients send IDs and quantities only, never prices or modes.
export function priceAddons(
  options: AddonOption[],
  selection: AddonSelectionItem[],
  passengers: number,
): { error: string } | { rows: PricedAddon[]; cents: number } {
  const byId = new Map(options.map((option) => [option.id, option]));
  const seen = new Set<string>();
  const exclusive = new Set<string>();
  const rows: PricedAddon[] = [];
  for (const { addonId, quantity } of selection) {
    const option = byId.get(addonId);
    if (!option)
      return { error: "One of the selected add-ons is no longer available." };
    if (seen.has(addonId)) return { error: "Duplicate service selection." };
    seen.add(addonId);
    if (quantity === 0) continue;
    if (!Number.isInteger(quantity) || quantity < 1) {
      return {
        error: `Choose a whole number of 1 or more for “${option.name}”.`,
      };
    }
    if (option.vehicleCapacity !== undefined) {
      const minimum = minimumVehicles(passengers, option.vehicleCapacity);
      if (minimum === null || option.pricing !== "PER_BOOKING")
        return {
          error: "Transfer capacity unavailable. Please contact reservations.",
        };
      if (quantity < minimum)
        return {
          error: `Please select at least ${minimum} vehicles for your group.`,
        };
    }
    if (option.selectMode === "SINGLE" && option.groupName) {
      if (exclusive.has(option.groupName))
        return { error: `Select only one service in ${option.groupName}.` };
      exclusive.add(option.groupName);
    }
    rows.push({
      addonId,
      name: option.name,
      groupName: option.groupName,
      pricing: option.pricing,
      unitPriceUsd: option.priceUsd,
      quantity: quantity * (option.pricing === "PER_PERSON" ? passengers : 1),
    });
  }
  return { rows, cents: addonCents(rows) };
}

/** Invert the multiplier exactly once when editing a saved selection. */
export function restoreSelection(
  options: AddonOption[],
  snapshots: (AddonCharge & { addonId: string | null })[],
  passengers: number,
) {
  const selection: AddonSelectionItem[] = [];
  let changed = false;
  for (const row of snapshots) {
    const option = options.find((item) => item.id === row.addonId);
    const quantity =
      row.quantity / (row.pricing === "PER_PERSON" ? passengers : 1);
    if (
      !option ||
      row.pricing !== option.pricing ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      changed = true;
      continue;
    }
    if (usdCents(row.unitPriceUsd) !== usdCents(option.priceUsd))
      changed = true;
    selection.push({ addonId: option.id, quantity });
  }
  return { selection, changed };
}
