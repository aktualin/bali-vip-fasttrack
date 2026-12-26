import { z } from "zod";
import { activeAddonLinks, checkoutOptions } from "./addon-catalog";
import {
  passengerCount,
  priceAddons,
  serviceCents,
  type AddonSelectionItem,
  type PassengerCounts,
  type Rates,
} from "./booking-pricing";
import type { Prisma } from "./generated/prisma/client";

// Quantities are unlimited for guests; the cap is only a payload sanity bound
// (the total-cents range check in quoteBooking rejects absurd money amounts).
export const addonSelectionSchema = z
  .array(
    z.object({
      addonId: z.string().min(1),
      quantity: z.number().int().min(0).max(10_000),
    }),
  )
  .max(50);

type ProductWithAddons = Prisma.ProductGetPayload<{
  select: { category: true; addons: typeof activeAddonLinks };
}>;

/** Authoritative quote, using the booking's original rates on edits. */
export function quoteBooking(
  product: ProductWithAddons,
  rates: Rates,
  counts: PassengerCounts,
  selection: AddonSelectionItem[],
  arrival = false,
) {
  const extras = priceAddons(
    checkoutOptions(product.addons, arrival),
    selection,
    passengerCount(counts),
  );
  if ("error" in extras) return extras;
  const cents = serviceCents(product.category, rates, counts) + extras.cents;
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > 9_999_999_999) {
    return { error: "Please check the booking quantities and prices." };
  }
  return { rows: extras.rows, totalUsd: cents / 100 };
}
