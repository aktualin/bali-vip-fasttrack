import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { TAG_PRODUCTS } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

/**
 * Public tour-package reads (tondest-style catalog). Cached exactly like the
 * airport catalog: `'use cache'` + `cacheTag(TAG_PRODUCTS)` + `cacheLife("hours")`,
 * so admin mutations that call `updateTag(TAG_PRODUCTS)` invalidate tours too.
 * Every value crossing the RSC boundary is mapped to a plain DTO — Prisma
 * `Decimal` instances cannot be passed to client components.
 */

export interface TourCountryOption {
  country: string;
  count: number;
}

export interface TourDestinationOption {
  destination: string;
  country: string;
  count: number;
}

export interface TourSummaryDto {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  destination: string;
  country: string;
  durationDays: number;
  nights: number;
  packageTag: string | null;
  priceFromUsd: number;
  imageUrl: string | null;
  imageAlt: string | null;
}

export interface TourItineraryStopDto {
  day: number;
  name: string;
  description: string | null;
  tags: string[];
}

export interface TourPriceTierDto {
  pax: number;
  pricePerPaxUsd: number;
}

export interface TourDetailDto extends TourSummaryDto {
  description: string;
  highlights: string[];
  inclusions: string[];
  exclusions: string[];
  termsAndConditions: string | null;
  stops: TourItineraryStopDto[];
  tiers: TourPriceTierDto[];
  images: { url: string; alt: string | null }[];
  priceAdultUsd: number;
  priceChildUsd: number;
  minAdvanceHours: number;
}

export interface TourFilter {
  loc?: string;
  country?: string;
}

function tourWhere(filter?: TourFilter) {
  return {
    category: "TOUR_PACKAGE" as const,
    isActive: true,
    ...(filter?.country ? { country: filter.country } : {}),
    ...(filter?.loc
      ? { tourInfo: { is: { destination: filter.loc } } }
      : {}),
  };
}

function priceFrom(
  priceAdultUsd: number,
  tiers: { pricePerPaxUsd: number }[],
): number {
  if (!tiers.length) return priceAdultUsd;
  return Math.min(...tiers.map((tier) => tier.pricePerPaxUsd));
}

export async function getTourCountries(): Promise<TourCountryOption[]> {
  "use cache";
  cacheTag(TAG_PRODUCTS);
  cacheLife("hours");
  const rows = await prisma.product.findMany({
    where: { category: "TOUR_PACKAGE", isActive: true },
    select: { country: true },
  });
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.country, (counts.get(row.country) ?? 0) + 1);
  }
  return Array.from(counts, ([country, count]) => ({ country, count })).sort(
    (a, b) => b.count - a.count || a.country.localeCompare(b.country),
  );
}

export async function getTourDestinations(
  country?: string,
): Promise<TourDestinationOption[]> {
  "use cache";
  cacheTag(TAG_PRODUCTS);
  cacheLife("hours");
  const rows = await prisma.product.findMany({
    where: {
      category: "TOUR_PACKAGE",
      isActive: true,
      ...(country ? { country } : {}),
    },
    select: { country: true, tourInfo: { select: { destination: true } } },
  });
  const counts = new Map<string, TourDestinationOption>();
  for (const row of rows) {
    const destination = row.tourInfo?.destination;
    if (!destination) continue;
    const key = `${row.country}::${destination}`;
    const entry = counts.get(key);
    if (entry) entry.count += 1;
    else
      counts.set(key, { destination, country: row.country, count: 1 });
  }
  return Array.from(counts.values()).sort(
    (a, b) => b.count - a.count || a.destination.localeCompare(b.destination),
  );
}

export async function getTourSummaries(
  filter?: TourFilter,
): Promise<TourSummaryDto[]> {
  "use cache";
  cacheTag(TAG_PRODUCTS);
  cacheLife("hours");
  const rows = await prisma.product.findMany({
    where: tourWhere(filter),
    include: {
      tourInfo: { include: { tiers: { orderBy: { pax: "asc" } } } },
      images: { orderBy: { order: "asc" } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows
    .filter((row) => row.tourInfo)
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      shortDescription: row.shortDescription,
      destination: row.tourInfo!.destination,
      country: row.country,
      durationDays: row.tourInfo!.durationDays,
      nights: row.tourInfo!.nights,
      packageTag: row.tourInfo!.packageTag,
      priceFromUsd: priceFrom(
        Number(row.priceAdultUsd),
        row.tourInfo!.tiers.map((tier) => ({
          pricePerPaxUsd: Number(tier.pricePerPaxUsd),
        })),
      ),
      imageUrl: row.images[0]?.url ?? null,
      imageAlt: row.images[0]?.alt ?? null,
    }));
}

export async function getTourBySlug(
  slug: string,
): Promise<TourDetailDto | null> {
  "use cache";
  cacheTag(TAG_PRODUCTS, `product:${slug}`);
  cacheLife("hours");
  const row = await prisma.product.findFirst({
    where: { slug, category: "TOUR_PACKAGE", isActive: true },
    include: {
      tourInfo: {
        include: {
          stops: { orderBy: [{ day: "asc" }, { sortOrder: "asc" }] },
          tiers: { orderBy: { pax: "asc" } },
        },
      },
      images: { orderBy: { order: "asc" } },
    },
  });
  if (!row?.tourInfo) return null;
  const info = row.tourInfo;
  const tiers: TourPriceTierDto[] = info.tiers.map((tier) => ({
    pax: tier.pax,
    pricePerPaxUsd: Number(tier.pricePerPaxUsd),
  }));
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortDescription: row.shortDescription,
    description: row.description,
    destination: info.destination,
    country: row.country,
    durationDays: info.durationDays,
    nights: info.nights,
    packageTag: info.packageTag,
    highlights: info.highlights,
    inclusions: row.inclusions,
    exclusions: row.exclusions,
    termsAndConditions: info.termsAndConditions,
    stops: info.stops.map((stop) => ({
      day: stop.day,
      name: stop.name,
      description: stop.description,
      tags: stop.tags,
    })),
    tiers,
    images: row.images.map((image) => ({ url: image.url, alt: image.alt })),
    priceFromUsd: priceFrom(Number(row.priceAdultUsd), tiers),
    priceAdultUsd: Number(row.priceAdultUsd),
    priceChildUsd: Number(row.priceChildUsd),
    minAdvanceHours: row.minAdvanceHours,
    imageUrl: row.images[0]?.url ?? null,
    imageAlt: row.images[0]?.alt ?? null,
  };
}

/**
 * Server-side tier pricing, mirroring the client display: the per-pax price
 * for the exact party size, clamped to the nearest published tier when the
 * size falls outside the table. Empty table = flat product pricing.
 */
export function tierPriceForPax(
  tiers: TourPriceTierDto[],
  pax: number,
): number | null {
  if (!tiers.length) return null;
  const exact = tiers.find((tier) => tier.pax === pax);
  if (exact) return exact.pricePerPaxUsd;
  const sorted = [...tiers].sort((a, b) => a.pax - b.pax);
  if (pax < sorted[0].pax) return sorted[0].pricePerPaxUsd;
  return sorted[sorted.length - 1].pricePerPaxUsd;
}
