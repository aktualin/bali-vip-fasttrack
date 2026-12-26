import "server-only";

import type { ProductCardDTO } from "@/components/site/product-card";
import type { getAirportServiceProducts } from "@/lib/catalog";

type CatalogProductRow = Awaited<
  ReturnType<typeof getAirportServiceProducts>
>[number];

/**
 * Map a cached Prisma product row to a plain, serializable DTO that can
 * cross into client components (Prisma Decimals are class instances and
 * cannot be passed over the RSC boundary).
 */
export function toProductCardDTO(product: CatalogProductRow): ProductCardDTO {
  return {
    slug: product.slug,
    name: product.name,
    badge: product.badge,
    shortDescription: product.shortDescription,
    country: product.country,
    locationLabel: product.locationLabel,
    airportCode: product.airport?.code ?? null,
    airportCity: product.airport?.city ?? null,
    priceFromUsd: Number(product.priceAdultUsd),
    imageUrl: product.images[0]?.url ?? null,
  };
}
