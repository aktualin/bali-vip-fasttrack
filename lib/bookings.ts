import "server-only";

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
          slug: true,
          name: true,
          category: true,
          locationLabel: true,
          minAdvanceHours: true,
          airport: { select: { code: true, name: true } },
          carProfile: { select: { area: true } },
          // Active catalog add-ons drive the "Additional Service" step; the
          // request-time read (never cached) keeps it fresh after admin edits.
          addons: {
            where: { isActive: true },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          },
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
      product: { select: { name: true, locationLabel: true } },
    },
  });
}
