import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { prisma } from "@/lib/prisma";

/**
 * Catalog data access layer.
 *
 * Public reads are cached with `use cache` + `cacheTag` so listing/product
 * pages prerender into the static shell (cacheComponents). Admin mutations
 * call `updateTag(TAG_PRODUCTS)` / `updateTag(TAG_AIRPORTS)` to refresh.
 */

export const TAG_PRODUCTS = "products";
export const TAG_AIRPORTS = "airports";

const productCardSelect = {
  id: true,
  slug: true,
  name: true,
  badge: true,
  shortDescription: true,
  serviceType: true,
  country: true,
  locationLabel: true,
  priceAdultUsd: true,
  minAdvanceHours: true,
  isFeatured: true,
  sortOrder: true,
  images: {
    where: { order: 0 },
    take: 1,
    select: { url: true, alt: true },
  },
  airport: { select: { code: true, city: true } },
} as const;

export type ProductCard = Awaited<ReturnType<typeof getAirportServiceProducts>>[number];

export async function getAirports() {
  "use cache";
  cacheTag(TAG_AIRPORTS);
  cacheLife("hours");

  return prisma.airport.findMany({
    orderBy: { code: "asc" },
    select: { id: true, code: true, name: true, city: true, country: true },
  });
}

export async function getAirportServiceProducts(country?: string) {
  "use cache";
  cacheTag(TAG_PRODUCTS);
  cacheLife("hours");

  return prisma.product.findMany({
    where: {
      category: "AIRPORT_SERVICE",
      isActive: true,
      ...(country && country !== "all" ? { country } : {}),
    },
    orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: productCardSelect,
  });
}

export async function getProductsByAirportCode(airportCode?: string) {
  "use cache";
  cacheTag(TAG_PRODUCTS);
  cacheLife("hours");

  return prisma.product.findMany({
    where: {
      category: "AIRPORT_SERVICE",
      isActive: true,
      ...(airportCode ? { airport: { code: airportCode } } : {}),
    },
    orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: productCardSelect,
  });
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheTag(TAG_PRODUCTS, `product:${slug}`);
  cacheLife("hours");

  return prisma.product.findFirst({
    where: { slug, isActive: true },
    include: {
      images: { orderBy: { order: "asc" } },
      airport: true,
    },
  });
}
