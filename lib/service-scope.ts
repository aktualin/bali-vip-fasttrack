import { packages } from "./bali-services";
import type { Prisma } from "@/lib/generated/prisma/client";

export const serviceTypes = ["FAST_TRACK", "MEET_GREET", "LOUNGE"] as const;

// Some older packages were filed under MEET_GREET despite including a car.
// Keep them available to booking history only.
export const serviceScope = {
  category: "AIRPORT_SERVICE",
  serviceType: { in: [...serviceTypes] },
  NOT: [
    { slug: { contains: "transfer", mode: "insensitive" } },
    { name: { contains: "transfer", mode: "insensitive" } },
  ],
} satisfies Prisma.ProductWhereInput;

export const visibleService = {
  ...serviceScope,
  slug: { in: packages.map((p) => p.option.slug) },
  isActive: true,
} satisfies Prisma.ProductWhereInput;

export const bookableService = {
  ...visibleService,
  priceAdultUsd: { gt: 0 },
} satisfies Prisma.ProductWhereInput;
