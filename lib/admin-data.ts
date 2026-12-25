import "server-only";

import type { BookingStatus } from "@/lib/generated/prisma/enums";
import { pageToSkipTake } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { bookableService, serviceScope } from "@/lib/service-scope";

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
          where: { ...serviceScope, id: { in: Array.from(perProduct.keys()) } },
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

export interface PageOptions {
  /** 1-based page number. */
  page: number;
  perPage: number;
}

export async function getAdminProducts({ page, perPage }: PageOptions) {
  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where: serviceScope,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      ...pageToSkipTake(page, perPage),
      include: {
        airport: { select: { code: true, city: true } },
        _count: { select: { bookings: true, images: true } },
      },
    }),
    prisma.product.count({ where: serviceScope }),
  ]);
  return { items, total };
}

export async function getAdminProduct(id: string) {
  return prisma.product.findUnique({
    where: { id, ...serviceScope },
    include: {
      images: { orderBy: { order: "asc" } },
      airport: true,
      addons: { include: { group: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
      // 1-1 tour extension (null for non-tour products); stops/tiers come
      // pre-sorted so the admin editor renders in public order.
      tourInfo: {
        include: {
          stops: { orderBy: [{ day: "asc" }, { sortOrder: "asc" }] },
          tiers: { orderBy: { pax: "asc" } },
        },
      },
      carProfile: true,
      carPackages: { orderBy: [{ sortOrder: "asc" }, { perDayUsd: "asc" }] },
    },
  });
}

export async function getAdminBookings(
  status: BookingStatus | undefined,
  { page, perPage }: PageOptions,
) {
  const where = status ? { status } : undefined;
  const [items, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...pageToSkipTake(page, perPage),
      include: {
        payments: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { status: true, provider: true },
        },
      },
    }),
    prisma.booking.count({ where }),
  ]);
  return { items, total };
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

/* ---------------------------------------------------------------- */
/* Cross-product add-on admin                                          */
/* ---------------------------------------------------------------- */

export interface AdminAddonFilter {
  category?: string;
  productId?: string;
  active?: "all" | "active" | "inactive";
}

export type AdminAddonListItem = {
  id: string;
  name: string;
  description: string | null;
  priceUsd: number;
  pricing: "PER_BOOKING" | "PER_PERSON";
  groupName: string | null;
  selectMode: "MULTIPLE" | "SINGLE";
  isActive: boolean;
  sortOrder: number;
  product: { id: string; name: string; slug: string; category: string };
};

/** All add-ons across products, paginated + filtered (Decimal → number). */
export async function getAdminAddons(
  { page, perPage }: PageOptions,
  filter: AdminAddonFilter = {},
) {
  const where = {
    product: {
      ...serviceScope,
      ...(filter.category ? { category: filter.category as never } : {}),
      ...(filter.productId ? { id: filter.productId } : {}),
    },
    ...(filter.active === "active"
      ? { isActive: true }
      : filter.active === "inactive"
        ? { isActive: false }
        : {}),
  } as const;
  const [rows, total] = await Promise.all([
    prisma.serviceAddon.findMany({
      where,
      orderBy: [
        { product: { name: "asc" } },
        { sortOrder: "asc" },
        { name: "asc" },
      ],
      ...pageToSkipTake(page, perPage),
      include: {
        product: { select: { id: true, name: true, slug: true, category: true } },
        group: { select: { selectMode: true } },
      },
    }),
    prisma.serviceAddon.count({ where }),
  ]);
  const items: AdminAddonListItem[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    priceUsd: Number(row.priceUsd),
    pricing: row.pricing,
    groupName: row.groupName,
    selectMode: row.group?.selectMode ?? "MULTIPLE",
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    product: row.product,
  }));
  return { items, total };
}

export async function getAdminAddonById(id: string) {
  const row = await prisma.serviceAddon.findUnique({
    where: { id },
    include: {
      product: {
        select: { id: true, name: true, slug: true, category: true },
      },
      group: { select: { selectMode: true } },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    priceUsd: Number(row.priceUsd),
    pricing: row.pricing,
    groupName: row.groupName,
    selectMode: row.group?.selectMode ?? ("MULTIPLE" as const),
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    productId: row.productId,
    product: row.product,
  };
}

/** Shape of the single-row edit payload (AdminAddonEditForm). */
export type AdminAddonEdit = NonNullable<Awaited<ReturnType<typeof getAdminAddonById>>>;

/** Product dropdown for the add-on filter/form (plain strings, no Decimal). */
export async function getAdminProductOptions() {
  const products = await prisma.product.findMany({
    where: serviceScope,
    orderBy: { name: "asc" },
    select: { id: true, name: true, category: true },
  });
  return products;
}

/* ---------------------------------------------------------------- */
/* Dashboard charts                                                    */
/* ---------------------------------------------------------------- */

export async function getAdminCharts() {
  const now = new Date();
  const monthWindowStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const dayWindowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);

  const [recent, paidAllTime, statusGroups] = await Promise.all([
    // Booking VOLUME: every status, last 12 months.
    prisma.booking.findMany({
      where: { createdAt: { gte: monthWindowStart } },
      select: { createdAt: true },
    }),
    // MONEY: revenue statuses only (matches the stat-card definition).
    prisma.booking.findMany({
      where: { status: { in: REVENUE_STATUSES } },
      select: { createdAt: true, productId: true, totalUsd: true },
    }),
    prisma.booking.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  // Revenue per calendar month (last 12) — money only counts revenue statuses.
  const revenueByMonth = new Map<string, number>();
  const bookingsByMonth = new Map<string, number>();
  for (let i = 0; i < 12; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    revenueByMonth.set(key, 0);
    bookingsByMonth.set(key, 0);
  }
  const bookingsByDay = new Map<string, number>();
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(dayWindowStart);
    d.setDate(d.getDate() + i);
    bookingsByDay.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, 0);
  }
  const dayKeyOf = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  for (const booking of recent) {
    const monthKey = `${booking.createdAt.getFullYear()}-${String(booking.createdAt.getMonth() + 1).padStart(2, "0")}`;
    if (bookingsByMonth.has(monthKey)) {
      bookingsByMonth.set(monthKey, (bookingsByMonth.get(monthKey) ?? 0) + 1);
    }
    const dayKey = dayKeyOf(booking.createdAt);
    if (bookingsByDay.has(dayKey)) {
      bookingsByDay.set(dayKey, (bookingsByDay.get(dayKey) ?? 0) + 1);
    }
  }
  const revenueByProduct = new Map<string, number>();
  for (const booking of paidAllTime) {
    const monthKey = `${booking.createdAt.getFullYear()}-${String(booking.createdAt.getMonth() + 1).padStart(2, "0")}`;
    if (revenueByMonth.has(monthKey)) {
      revenueByMonth.set(monthKey, (revenueByMonth.get(monthKey) ?? 0) + Number(booking.totalUsd));
    }
    revenueByProduct.set(
      booking.productId,
      (revenueByProduct.get(booking.productId) ?? 0) + Number(booking.totalUsd),
    );
  }

  // Top products + revenue per category (all time, paid).
  const productRows =
    revenueByProduct.size > 0
      ? await prisma.product.findMany({
          where: { ...serviceScope, id: { in: Array.from(revenueByProduct.keys()) } },
          select: { id: true, name: true, category: true },
        })
      : [];
  const revenueByCategory = new Map<string, number>();
  const topProducts = productRows
    .map((product) => ({
      name: product.name,
      revenueUsd: Math.round((revenueByProduct.get(product.id) ?? 0) * 100) / 100,
      category: product.category,
    }))
    .sort((a, b) => b.revenueUsd - a.revenueUsd)
    .slice(0, 5);
  for (const product of productRows) {
    revenueByCategory.set(
      product.category,
      (revenueByCategory.get(product.category) ?? 0) + (revenueByProduct.get(product.id) ?? 0),
    );
  }

  const STATUS_LABELS: Record<string, string> = {
    PENDING: "Pending",
    PAYMENT_PAID: "Paid",
    CONFIRMED: "Confirmed",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };

  return {
    revenueMonthly: Array.from(revenueByMonth, ([month, revenueUsd]) => ({
      month,
      revenueUsd: Math.round(revenueUsd * 100) / 100,
      bookings: bookingsByMonth.get(month) ?? 0,
    })),
    bookingsDaily: Array.from(bookingsByDay, ([date, count]) => ({
      date,
      count,
    })),
    statusDistribution: (["PENDING", "PAYMENT_PAID", "CONFIRMED", "COMPLETED", "CANCELLED"] as const)
      .map((status) => ({
        name: STATUS_LABELS[status],
        value: statusGroups.find((g) => g.status === status)?._count._all ?? 0,
      }))
      .filter((entry) => entry.value > 0),
    revenueByCategory: Array.from(revenueByCategory, ([category, value]) => ({
      category,
      revenueUsd: Math.round(value * 100) / 100,
    })).sort((a, b) => b.revenueUsd - a.revenueUsd),
    topProducts,
  };
}

export async function getAdminUsers({ page, perPage }: PageOptions) {
  const [items, total] = await Promise.all([
    prisma.adminUser.findMany({
      orderBy: { createdAt: "asc" },
      ...pageToSkipTake(page, perPage),
      select: { id: true, email: true, name: true, createdAt: true },
    }),
    prisma.adminUser.count(),
  ]);
  return { items, total };
}
