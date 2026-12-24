import "server-only";

// USD fixtures (adult / child). Infants are free in the local test scenario.
const fixtures: Record<string, [number, number]> = {
  "fast-track-arrival-dps": [45, 30],
  "fast-track-departure-dps": [50, 35],
  "meet-greet-arrival-dps": [20, 15],
  "meet-greet-departure-dps": [25, 18],
  "meet-greet-lounge-departure-dps": [55, 35],
  "concordia-lounge-dps": [30, 20],
  "tujuwan-lounge-dps": [35, 22],
};

export function localRatesEnabled() {
  const db = process.env.DATABASE_URL;
  return (
    process.env.LOCAL_TEST_RATES === "true" &&
    !!db &&
    URL.canParse(db) &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(db).hostname)
  );
}

export function ratesFor(product: {
  slug: string;
  priceAdultUsd: unknown;
  priceChildUsd: unknown;
  priceInfantUsd: unknown;
}) {
  const fixture =
    localRatesEnabled() &&
    Number(product.priceAdultUsd) === 0 &&
    fixtures[product.slug];
  if (fixture) {
    return {
      testRates: true,
      priceAdultUsd: fixture[0],
      priceChildUsd: fixture[1],
      priceInfantUsd: 0,
    };
  }
  return {
    testRates: false,
    priceAdultUsd: Number(product.priceAdultUsd),
    priceChildUsd: Number(product.priceChildUsd),
    priceInfantUsd: Number(product.priceInfantUsd),
  };
}
