import type {
  Prisma,
  ServiceAddon,
  AddonGroup,
} from "@/lib/generated/prisma/client";
import type { AddonOption } from "./booking-pricing";

// Share the same relation filter and ordering between product pages, the
// checkout wizard and both pricing actions.
export const activeAddons = {
  where: { isActive: true },
  include: { group: true },
  orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
} satisfies Prisma.ServiceAddonFindManyArgs;

export function addonOption(
  row: ServiceAddon & { group: AddonGroup | null },
): AddonOption {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    groupName: row.groupName,
    selectMode: row.group?.selectMode ?? "MULTIPLE",
    pricing: row.pricing,
    priceUsd: Number(row.priceUsd),
    minQuantity: row.minQuantity,
    maxQuantity: row.maxQuantity,
  };
}
