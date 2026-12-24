import "server-only";

import { getProductBySlug } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

const scope = { category: "ACTIVITY", isActive: true } as const;

// Only the shared checkout catalog can supply bookable rates and extras.
// Keep published activities readable when checkout scope excludes them.
const lookup: (
  slug: string,
  category: "ACTIVITY",
) => ReturnType<typeof getProductBySlug> = getProductBySlug;

export async function getActivity(slug: string) {
  const product = await lookup(slug, scope.category);
  if (product) {
    if (product.category !== scope.category || !product.isActive) return null;
    return {
      ...product,
      checkout: {
        category: scope.category,
        addons: product.addons,
        testRates: product.testRates,
      },
    };
  }

  const listing = await prisma.product.findFirst({
    where: { ...scope, slug },
    include: { images: { orderBy: { order: "asc" } } },
  });
  if (!listing) return null;
  return {
    ...listing,
    priceAdultUsd: Number(listing.priceAdultUsd),
    priceChildUsd: Number(listing.priceChildUsd),
    priceInfantUsd: Number(listing.priceInfantUsd),
    checkout: null,
  };
}

export type ActivityParams = Record<string, string | string[] | undefined>;

export async function listActivities(params: ActivityParams) {
  function field(key: string) {
    const value = params[key];
    return typeof value === "string" ? value.trim() : "";
  }

  const q = field("q");
  const category = field("category");
  const country = field("country");
  const max = /^\d{1,8}(\.\d{1,2})?$/.test(field("max")) ? field("max") : "";
  const sort = ["asc", "desc", "name"].includes(field("sort"))
    ? field("sort")
    : "";

  // Badge is the operator-defined label within the ACTIVITY product category.
  const [labels, countries] = await Promise.all([
    prisma.product.findMany({
      where: scope,
      distinct: ["badge"],
      select: { badge: true },
      orderBy: { badge: "asc" },
    }),
    prisma.product.findMany({
      where: scope,
      distinct: ["country"],
      select: { country: true },
      orderBy: { country: "asc" },
    }),
  ]);

  const search = {
    contains: q.replace(/[\\%_]/g, "\\$&"),
    mode: "insensitive",
  } as const;
  const where = {
    ...scope,
    badge: category || undefined,
    country: country || undefined,
    priceAdultUsd: max ? { gt: 0, lte: Number(max) } : undefined,
    OR: q
      ? [{ name: search }, { locationLabel: search }, { country: search }]
      : undefined,
  };

  const total = await prisma.product.count({ where });
  const size = 12;
  const page = Math.min(
    Math.ceil(total / size) || 1,
    Math.max(1, Math.floor(Number(field("page"))) || 1),
  );
  const products = await prisma.product.findMany({
    where,
    select: {
      name: true,
      slug: true,
      badge: true,
      country: true,
      locationLabel: true,
      shortDescription: true,
      priceAdultUsd: true,
      images: {
        orderBy: { order: "asc" },
        take: 1,
        select: { url: true, alt: true },
      },
    },
    orderBy: [
      ...(sort === "asc" || sort === "desc"
        ? [{ priceAdultUsd: sort } as const]
        : sort === "name"
          ? []
          : [{ isFeatured: "desc" } as const, { sortOrder: "asc" } as const]),
      { name: "asc" },
      { slug: "asc" },
    ],
    skip: (page - 1) * size,
    take: size,
  });

  return {
    filters: { q, category, country, max, sort },
    categories: labels.flatMap(({ badge }) => (badge ? [badge] : [])),
    countries: countries.map((row) => row.country).filter(Boolean),
    products,
    total,
    page,
    hasNext: page * size < total,
  };
}
