import "server-only";

// Only published prices from Supabase are eligible for checkout.
export function ratesFor(product: {
  slug: string;
  priceAdultUsd: unknown;
  priceChildUsd: unknown;
  priceInfantUsd: unknown;
}) {
  return {
    testRates: false,
    priceAdultUsd: Number(product.priceAdultUsd),
    priceChildUsd: Number(product.priceChildUsd),
    priceInfantUsd: Number(product.priceInfantUsd),
  };
}
