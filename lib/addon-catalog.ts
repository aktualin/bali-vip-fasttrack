import type {
  Prisma,
  ServiceAddon,
  AddonGroup,
} from "@/lib/generated/prisma/client";
import { looksLikeHtml, sanitizeRichHtml } from "@/lib/richtext";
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
    // RTE content is sanitized HERE (server side) so client components (the
    // checkout add-on picker) may render it as trusted HTML. Legacy plain
    // text passes through untouched.
    description:
      row.description && looksLikeHtml(row.description)
        ? sanitizeRichHtml(row.description)
        : row.description,
    groupName: row.groupName,
    selectMode: row.group?.selectMode ?? "MULTIPLE",
    pricing: row.pricing,
    priceUsd: Number(row.priceUsd),
  };
}
