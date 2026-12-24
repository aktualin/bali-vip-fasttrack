import type { Prisma } from "@/lib/generated/prisma/client";

export const serviceTypes = ["FAST_TRACK", "MEET_GREET", "LOUNGE"] as const;

// Some older packages were filed under MEET_GREET despite including a car.
// Keep them available to booking history only.
const notLegacyTransfer = {
  NOT: [
    { slug: { contains: "transfer", mode: "insensitive" } },
    { name: { contains: "transfer", mode: "insensitive" } },
  ],
} satisfies Prisma.ProductWhereInput;

/**
 * Full public catalog (tondest-style directory): every active airport
 * service of any service type, at every airport. Prices are validated
 * separately (database price or local test fixture) because test-rate
 * products carry a 0 price in the database.
 */
export const catalogScope = {
  category: "AIRPORT_SERVICE",
  isActive: true,
  ...notLegacyTransfer,
} satisfies Prisma.ProductWhereInput;

/** Active airport services with a published database price. */
export const bookableService = {
  ...catalogScope,
  priceAdultUsd: { gt: 0 },
} satisfies Prisma.ProductWhereInput;

/** Admin product list: the three core service types. */
export const serviceScope = {
  ...catalogScope,
  serviceType: { in: [...serviceTypes] },
} satisfies Prisma.ProductWhereInput;

/** Admin-manageable catalog: airport services plus car-rental vehicles. */
export const adminScope = {
  category: { in: ["AIRPORT_SERVICE", "CAR_RENTAL"] },
  isActive: true,
  ...notLegacyTransfer,
} satisfies Prisma.ProductWhereInput;
