import "server-only";

import type { BookingStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { adminScope, bookableService } from "@/lib/service-scope";

/**
 * Admin panel data access — request-time reads (never cached): the admin
 * must always see fresh state. Authorization is NOT done here; callers must
 * have passed requireAdmin().
 */

const REVENUE_STATUSES: BookingStatus[] = [
  "PAYMENT_PAID",
  "CONFIRMED",
  "COMPLETED",
];

export async function getAdminStats() {
  const [totalBookings, revenueAgg, statusGroups, productCount, paidBookings] =
    await Promise.all([
      prisma.booking.count(),
      prisma.booking.aggregate({
        where: { status: { in: REVENUE_STATUSES } },
        _sum: { totalUsd: true },
      }),
      prisma.booking.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.product.count({ where: bookableService }),
      prisma.booking.findMany({
        where: { status: { in: REVENUE_STATUSES } },
        select: { productId: true, adults: true, children: true, infants: true },
      }),
    ]);

  // Top products by paid bookings.
  const perProduct = new Map<
    string,
    { count: number; units: number; revenueUsd: number }
  >();
  for (const booking of paidBookings) {
    const entry = perProduct.get(booking.productId) ?? {
      count: 0,
      units: 0,
      revenueUsd: 0,
    };
    entry.count += 1;
    entry.units += booking.adults + booking.children + booking.infants;
    perProduct.set(booking.productId, entry);
  }
  const topProducts =
    perProduct.size > 0
      ? await prisma.product.findMany({
          where: { ...adminScope, id: { in: Array.from(perProduct.keys()) } },
          select: { id: true, name: true },
        })
      : [];
  const topSellers = topProducts
    .map((product) => ({
      ...product,
      ...(perProduct.get(product.id) ?? { count: 0, units: 0, revenueUsd: 0 }),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    totalBookings,
    revenueUsd: Number(revenueAgg._sum.totalUsd ?? 0),
    activeProducts: productCount,
    bookingsByStatus: Object.fromEntries(
      statusGroups.map((group) => [group.status, group._count._all]),
    ) as Partial<Record<BookingStatus, number>>,
    topSellers,
  };
}

export async function getRecentBookings(take = 8) {
  return prisma.booking.findMany({
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      code: true,
      productName: true,
      serviceDate: true,
      adults: true,
      children: true,
      infants: true,
      totalUsd: true,
      status: true,
      createdAt: true,
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true },
      },
    },
  });
}

export async function getAdminProducts() {
  return prisma.product.findMany({
    where: adminScope,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      airport: { select: { code: true, city: true } },
      _count: { select: { bookings: true, images: true } },
    },
  });
}

export async function getAdminProduct(id: string) {
  return prisma.product.findUnique({
    where: { id, ...adminScope },
    include: {
      images: { orderBy: { order: "asc" } },
      airport: true,
      addons: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
      carProfile: true,
      carPackages: { orderBy: [{ sortOrder: "asc" }, { perDayUsd: "asc" }] },
    },
  });
}

export async function getAdminBookings(status?: BookingStatus) {
  return prisma.booking.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true, provider: true },
      },
    },
  });
}

export async function getAdminBooking(id: string) {
  return prisma.booking.findUnique({
    where: { id },
    include: {
      passengers: true,
      addons: { orderBy: { name: "asc" } },
      payments: { orderBy: { createdAt: "desc" } },
      product: { select: { id: true, name: true, slug: true } },
    },
  });
}

export async function getAdminUsers() {
  return prisma.adminUser.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, name: true, createdAt: true },
  });
}
