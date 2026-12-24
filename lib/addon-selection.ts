import { z } from "zod";
import { activeAddons, addonOption } from "./addon-catalog";
import {
  passengerCount,
  priceAddons,
  serviceCents,
  type AddonSelectionItem,
  type PassengerCounts,
  type Rates,
} from "./booking-pricing";
import type { Prisma } from "./generated/prisma/client";

export const addonSelectionSchema = z
  .array(
    z.object({
      addonId: z.string().min(1),
      quantity: z.number().int().min(0).max(99),
    }),
  )
  .max(50);

type ProductWithAddons = Prisma.ProductGetPayload<{
  select: { category: true; addons: typeof activeAddons };
}>;

/** Authoritative quote, using the booking's original rates on edits. */
export function quoteBooking(
  product: ProductWithAddons,
  rates: Rates,
  counts: PassengerCounts,
  selection: AddonSelectionItem[],
) {
  const extras = priceAddons(
    product.addons.map(addonOption),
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
