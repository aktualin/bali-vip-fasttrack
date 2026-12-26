import { transferGroup } from "./arrival-services";
import type {
  Prisma,
  ProductAddon,
  AddonMaster,
} from "@/lib/generated/prisma/client";
import { looksLikeHtml, sanitizeRichHtml } from "@/lib/richtext";
import type { AddonOption } from "./booking-pricing";

/**
 * Add-on reads go through the GLOBAL master catalog: products attach master
 * entries via ProductAddon ("pilih & tempel"), with a thin per-product layer —
 * display order + optional price override (null = master default). Group
 * heading + SINGLE/MULTIPLE live on the master row.
 */

// Shared relation filter + ordering for every site that lists a product's
// add-ons (checkout wizard, booking actions, admin editor).
export const activeAddonLinks = {
  where: { master: { isActive: true } },
  include: { master: true },
  orderBy: [
    { sortOrder: "asc" },
    { master: { sortOrder: "asc" } },
    { master: { name: "asc" } },
  ],
} satisfies Prisma.ProductAddonFindManyArgs;

export function checkoutOptions(
  links: (ProductAddon & { master: AddonMaster })[],
  arrival: boolean,
) {
  return links.map((link) => {
    const option = addonOption(link);
    if (arrival && option.groupName === transferGroup) {
      option.vehicleCapacity = link.master.vehicleCapacity;
      option.selectMode = "SINGLE";
    }
    return option;
  });
}

export function addonOption(
  link: ProductAddon & { master: AddonMaster },
): AddonOption {
  const master = link.master;
  return {
    // Checkout ids are MASTER ids — stable across products and the drift key
    // for BookingAddon snapshots.
    id: master.id,
    name: master.name,
    // RTE content is sanitized HERE (server side) so client components (the
    // checkout add-on picker) may render it as trusted HTML. Legacy plain
    // text passes through untouched.
    description:
      master.description && looksLikeHtml(master.description)
        ? sanitizeRichHtml(master.description)
        : master.description,
    groupName: master.groupName,
    selectMode: master.selectMode,
    pricing: master.pricing,
    priceUsd: Number(link.priceUsd ?? master.priceUsd),
  };
}
