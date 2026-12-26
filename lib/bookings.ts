import { arrivalProductFields } from "./arrival-services";
import "server-only";

import { activeAddonLinks } from "@/lib/addon-catalog";
import { prisma } from "@/lib/prisma";

/**
 * Booking data access layer — request-time reads (never cached: booking
 * state changes through checkout and must always be fresh).
 */
export async function getBookingByCode(code: string) {
  return prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      passengers: { orderBy: { type: "asc" } },
      addons: { orderBy: { name: "asc" } },
      payments: { orderBy: { createdAt: "desc" } },
      product: {
        select: {
          ...arrivalProductFields,
          name: true,
          locationLabel: true,
          airport: { select: { code: true, name: true } },
          carProfile: { select: { area: true } },
          // Active catalog add-ons drive the "Additional Service" step; the
          // request-time read (never cached) keeps it fresh after admin edits.
          addons: activeAddonLinks,
        },
      },
    },
  });
}

export async function getBookingByVoucherCode(code: string) {
  return prisma.booking.findUnique({
    where: { voucherCode: code.toUpperCase() },
    include: {
      passengers: { orderBy: { type: "asc" } },
      addons: { orderBy: { name: "asc" } },
      payments: { select: { status: true } },
      product: { select: { category: true, locationLabel: true, slug: true } },
    },
  });
}
