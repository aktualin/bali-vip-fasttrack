import type { Prisma } from "@/lib/generated/prisma/client";

export const serviceTypes = [
  "FAST_TRACK",
  "MEET_GREET",
  "LOUNGE",
  "BUNDLE",
  "EVOA",
  "TRANSFER",
] as const;

// Preserve the original retired bundles without filtering products by words in
// their name. A standalone transfer can have its own catalog entry and extras.
const airportScope = {
  category: "AIRPORT_SERVICE",
  slug: {
    notIn: [
      "meet-greet-arrival-with-transfer-dps",
      "meet-greet-departure-with-transfer-dps",
      "airport-transfer-meet-greet-lounge-dps",
    ],
  },
} satisfies Prisma.ProductWhereInput;

const trips = {
  category: { in: ["CAR_RENTAL", "TOUR_PACKAGE", "ACTIVITY"] },
} satisfies Prisma.ProductWhereInput;

export const catalogScope = {
  isActive: true,
  OR: [airportScope, trips],
} satisfies Prisma.ProductWhereInput;

export const bookableService = {
  ...catalogScope,
  priceAdultUsd: { gt: 0 },
} satisfies Prisma.ProductWhereInput;

// Admins can edit unpublished products and configure their add-ons.
export const serviceScope = {
  OR: [{ category: "AIRPORT_SERVICE" }, trips],
} satisfies Prisma.ProductWhereInput;
