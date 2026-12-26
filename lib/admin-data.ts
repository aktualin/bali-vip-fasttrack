import "server-only";

import type { Prisma } from "@/lib/generated/prisma/client";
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

export interface PageOptions {
  /** 1-based page number. */
  page: number;
  perPage: number;
  /** Free-text filter for the admin table search box (case-insensitive). */
  search?: string;
}

/** Postgres `contains` that ignores case — what the admin search boxes expect. */
function containsInsensitive(term: string) {
  return { contains: term, mode: "insensitive" as const };
}

export async function getAdminProducts({ page, perPage, search }: PageOptions) {
  const where = {
    ...serviceScope,
    ...(search
      ? { OR: [{ name: containsInsensitive(search) }, { slug: containsInsensitive(search) }] }
      : {}),
  } satisfies Prisma.ProductWhereInput;
  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      ...pageToSkipTake(page, perPage),
      include: {
        airport: { select: { code: true, city: true } },
        _count: { select: { bookings: true, images: true } },
      },
    }),
    prisma.product.count({ where }),
  ]);
  return { items, total };
}

export async function getAdminProduct(id: string) {
  return prisma.product.findUnique({
    where: { id, ...serviceScope },
    include: {
      images: { orderBy: { order: "asc" } },
      airport: true,
      // Add-ons come from getProductAddonAttachmentData (master catalog +
      // links) — no include needed here.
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
  { page, perPage, search }: PageOptions,
) {
  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { code: containsInsensitive(search) },
            { productName: containsInsensitive(search) },
            { contactFirstName: containsInsensitive(search) },
            { contactLastName: containsInsensitive(search) },
            { contactEmail: containsInsensitive(search) },
          ],
        }
      : {}),
  } satisfies Prisma.BookingWhereInput;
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
      // Payment attempts render through getBookingPayments (paginated + searchable).
      product: { select: { id: true, name: true, slug: true } },
    },
  });
}

/* ---------------------------------------------------------------- */
/* Add-on MASTER catalog admin                                         */
/* ---------------------------------------------------------------- */

export interface AdminAddonMasterFilter {
  groupName?: string;
  search?: string;
  active?: "all" | "active" | "inactive";
}

export type AdminAddonMasterItem = {
  id: string;
  name: string;
  description: string | null;
  priceUsd: number;
  pricing: "PER_BOOKING" | "PER_PERSON";
  groupName: string | null;
  selectMode: "MULTIPLE" | "SINGLE";
  isActive: boolean;
  sortOrder: number;
  /** How many products currently paste this master. */
  linkedProducts: number;
};

function masterItem(
  row: {
    id: string;
    name: string;
    description: string | null;
    priceUsd: unknown;
    pricing: "PER_BOOKING" | "PER_PERSON";
    groupName: string | null;
    selectMode: "MULTIPLE" | "SINGLE";
    isActive: boolean;
    sortOrder: number;
  },
  linkedProducts: number,
): AdminAddonMasterItem {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    priceUsd: Number(row.priceUsd),
    pricing: row.pricing,
    groupName: row.groupName,
    selectMode: row.selectMode,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    linkedProducts,
  };
}

/** The master catalog, paginated + filtered by group/status/name (Decimal → number). */
export async function getAdminAddonMasters(
  { page, perPage }: PageOptions,
  filter: AdminAddonMasterFilter = {},
) {
  const where = {
    ...(filter.groupName ? { groupName: filter.groupName } : {}),
    ...(filter.search ? { name: containsInsensitive(filter.search) } : {}),
    ...(filter.active === "active"
      ? { isActive: true }
      : filter.active === "inactive"
        ? { isActive: false }
        : {}),
  } as const;
  const [rows, total] = await Promise.all([
    prisma.addonMaster.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      ...pageToSkipTake(page, perPage),
      include: { _count: { select: { productLinks: true } } },
    }),
    prisma.addonMaster.count({ where }),
  ]);
  return {
    items: rows.map((row) => masterItem(row, row._count.productLinks)),
    total,
  };
}

/** Distinct group names for the filter dropdown. */
export async function getAdminAddonGroupNames() {
  const rows = await prisma.addonMaster.findMany({
    where: { groupName: { not: null } },
    select: { groupName: true },
    distinct: ["groupName"],
    orderBy: { groupName: "asc" },
  });
  return rows
    .map((row) => row.groupName)
    .filter((name): name is string => Boolean(name));
}

/** Full master catalog + a product's current links, for the attach panel. */
export async function getProductAddonAttachmentData(productId: string) {
  const [masters, links] = await Promise.all([
    prisma.addonMaster.findMany({
      orderBy: [{ groupName: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { productLinks: true } } },
    }),
    prisma.productAddon.findMany({
      where: { productId },
      include: { master: { include: { _count: { select: { productLinks: true } } } } },
      orderBy: [
        { sortOrder: "asc" },
        { master: { sortOrder: "asc" } },
        { master: { name: "asc" } },
      ],
    }),
  ]);
  return {
    masters: masters.map((master) => masterItem(master, master._count.productLinks)),
    links: links.map((link) => ({
      masterId: link.masterId,
      priceUsd: link.priceUsd === null ? null : Number(link.priceUsd),
      sortOrder: link.sortOrder,
      master: masterItem(link.master, link.master._count.productLinks),
    })),
    attachedMasterIds: links.map((link) => link.masterId),
  };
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

export async function getAdminUsers({ page, perPage, search }: PageOptions) {
  const where = {
    ...(search
      ? {
          OR: [
            { email: containsInsensitive(search) },
            { name: containsInsensitive(search) },
          ],
        }
      : {}),
  } satisfies Prisma.AdminUserWhereInput;
  const [items, total] = await Promise.all([
    prisma.adminUser.findMany({
      where,
      orderBy: { createdAt: "asc" },
      ...pageToSkipTake(page, perPage),
      select: { id: true, email: true, name: true, createdAt: true },
    }),
    prisma.adminUser.count({ where }),
  ]);
  return { items, total };
}

/** Payment-attempt ledger of one booking, paginated + searchable by order id. */
export async function getBookingPayments(
  bookingId: string,
  { page, perPage, search }: PageOptions,
) {
  const where = {
    bookingId,
    ...(search ? { orderId: containsInsensitive(search) } : {}),
  } satisfies Prisma.PaymentWhereInput;
  const [items, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...pageToSkipTake(page, perPage),
    }),
    prisma.payment.count({ where }),
  ]);
  return { items, total };
}
