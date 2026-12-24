import "server-only";
import { ratesFor } from "./rates";

import { cacheLife, cacheTag } from "next/cache";

import { prisma } from "@/lib/prisma";
import { catalogScope } from "@/lib/service-scope";

/**
 * Catalog data access layer.
 *
 * Public reads are cached with `use cache` + `cacheTag` so listing/product
 * pages prerender into the static shell (cacheComponents). Admin mutations
 * call `updateTag(TAG_PRODUCTS)` / `updateTag(TAG_AIRPORTS)` to refresh.
 */

export const TAG_PRODUCTS = "products";
export const TAG_AIRPORTS = "airports";

// Display photos in place of the original seed illustrations. Custom images
// added by the operator always keep their configured URLs.
const seedPhotos: Record<string, string> = {
  "fasttrack-departure-lounge-dps": "lounge",
  "meet-greet-arrival-transfer-dps": "bali",
  "evoa-registration-dps": "visa",
  "meet-greet-departure-cgk": "terminal",
  "meet-greet-arrival-cgk": "jakarta",
  "transfer-meet-greet-lounge-dps": "transfer",
  "meet-greet-departure-transfer-dps": "wing",
  "meet-greet-arrival-lbj": "padar",
  "fasttrack-arrival-han": "flight",
  "fasttrack-lounge-departure-bkk": "departure",
};

function displayImage<T extends { url: string }>(image: T) {
  const match = image.url.match(/^\/images\/products\/([a-z-]+)\.svg$/);
  const photo = match && seedPhotos[match[1]];
  return photo ? { ...image, url: `/images/home/${photo}.webp` } : image;
}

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
  priceChildUsd: true,
  priceInfantUsd: true,
  minAdvanceHours: true,
  isFeatured: true,
  sortOrder: true,
  images: {
    where: { order: 0 },
    take: 1,
    select: { url: true, alt: true },
  },
  airport: { select: { code: true, city: true, name: true } },
} as const;

export type ProductCard = Awaited<
  ReturnType<typeof getAirportServiceProducts>
>[number];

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

  return listServices({ country: country === "all" ? undefined : country });
}

export async function getProductsByAirportCode(airportCode?: string) {
  "use cache";
  cacheTag(TAG_PRODUCTS);
  cacheLife("hours");

  return listServices({ airportCode });
}

async function listServices({
  country,
  airportCode,
}: {
  country?: string;
  airportCode?: string;
}) {
  const products = await prisma.product.findMany({
    where: {
      ...catalogScope,
      ...(country ? { country } : {}),
      ...(airportCode ? { airport: { code: airportCode } } : {}),
    },
    orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: productCardSelect,
  });
  // Serialize prices before crossing the Next.js cache boundary and
  // apply the effective rates (database price, or the local test fixture).
  // Only services with a usable adult price are listed.
  return products
    .map((product) => {
      const rates = ratesFor(product);
      return {
        ...product,
        ...rates,
        images: product.images.map(displayImage),
      };
    })
    .filter((product) => product.priceAdultUsd > 0);
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheTag(TAG_PRODUCTS, `product:${slug}`);
  cacheLife("hours");

  const product = await prisma.product.findFirst({
    where: { ...catalogScope, AND: { slug } },
    include: {
      images: { orderBy: { order: "asc" } },
      airport: true,
      addons: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      },
    },
  });
  if (!product) return null;
  return {
    ...product,
    ...ratesFor(product),
    // Older descriptions advertised an optional ride even in the exclusions.
    exclusions: product.exclusions.map((item) =>
      item.replace(/^Airport transfer \(.*\)$/i, "Airport transportation"),
    ),
    images: product.images.map(displayImage),
    addons: product.addons.map((addon) => ({
      ...addon,
      priceUsd: Number(addon.priceUsd),
    })),
  };
}

/** Active add-ons for a product id (booking panel + server-side pricing). */
export async function getActiveAddons(productId: string) {
  const addons = await prisma.serviceAddon.findMany({
    where: { productId, isActive: true, product: catalogScope },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return addons.map((addon) => ({
    ...addon,
    priceUsd: Number(addon.priceUsd),
  }));
}
