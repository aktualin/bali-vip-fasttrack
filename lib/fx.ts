import "server-only";

/**
 * Live USD → IDR conversion.
 *
 * Prices are stored and displayed in USD (the database is USD-only), but
 * Xendit charges integer IDR, so its charge is converted at the current
 * market rate at charge time — the IDR figure is never stored. (PayPal
 * charges USD natively and never goes through this module.) Rates come from
 * free, key-less public APIs:
 *
 *   1. https://api.frankfurter.dev/v1/latest   (ECB reference rates)
 *   2. https://open.er-api.com/v6/latest/USD   (daily, exchangerate-api.com)
 *
 * If both are unreachable (offline dev, API down) we degrade gracefully to
 * the USD_TO_IDR_RATE env var, then to a hard-coded last resort — a payment
 * must never fail just because a rate feed hiccuped. Results are cached in
 * process memory for FX_TTL_MS (10 min) so a checkout burst hits the network
 * at most once per TTL.
 */

export interface FxRate {
  /** IDR per 1 USD. */
  rate: number;
  /** Where the rate came from — surfaced in the UI for transparency. */
  source: "open.er-api.com" | "frankfurter.dev" | "env" | "fallback";
  /** Publication date of the rate (ISO-ish string from the provider). */
  asOf: string | null;
}

const DEFAULT_RATE = 16500;
const TTL_MS = 10 * 60 * 1000;

let cache: { value: FxRate; fetchedAt: number } | null = null;

function envRate(): FxRate {
  const parsed = Number(process.env.USD_TO_IDR_RATE ?? DEFAULT_RATE);
  const rate = Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_RATE;
  return {
    rate,
    source: process.env.USD_TO_IDR_RATE ? "env" : "fallback",
    asOf: null,
  };
}

async function fromErApi(signal: AbortSignal): Promise<FxRate | null> {
  const response = await fetch("https://open.er-api.com/v6/latest/USD", {
    signal,
    cache: "no-store",
  });
  if (!response.ok) return null;
  const json = (await response.json()) as {
    result?: string;
    rates?: Record<string, unknown>;
    time_last_update_utc?: string;
  };
  const idr = json.rates?.IDR;
  if (json.result !== "success" || typeof idr !== "number" || idr <= 0) {
    return null;
  }
  return { rate: idr, source: "open.er-api.com", asOf: json.time_last_update_utc ?? null };
}

async function fromFrankfurter(signal: AbortSignal): Promise<FxRate | null> {
  const response = await fetch(
    "https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR",
    { signal, cache: "no-store", redirect: "follow" },
  );
  if (!response.ok) return null;
  const json = (await response.json()) as {
    date?: string;
    rates?: Record<string, unknown>;
  };
  const idr = json.rates?.IDR;
  if (typeof idr !== "number" || idr <= 0) return null;
  return { rate: idr, source: "frankfurter.dev", asOf: json.date ?? null };
}

async function fetchLive(): Promise<FxRate | null> {
  // Frankfurter (ECB reference rates) is the primary source; er-api is the
  // fallback when the ECB feed is unreachable.
  for (const source of [fromFrankfurter, fromErApi]) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const rate = await source(controller.signal);
      if (rate) return rate;
    } catch {
      // provider unreachable — try the next one
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

/** Current USD→IDR rate, live when possible, cached for FX_TTL_MS. */
export async function getUsdIdrRate(): Promise<FxRate> {
  if (cache && Date.now() - cache.fetchedAt < TTL_MS) return cache.value;

  const live = await fetchLive();
  const value = live ?? envRate();
  // Stale-while-revalidate flavour: a failed live lookup caches briefly so
  // an outage doesn't turn into a request storm against dead providers.
  cache = { value, fetchedAt: Date.now() - (live ? 0 : TTL_MS - 60_000) };
  return value;
}

/** USD total → integer IDR at the given rate (gateway-safe rounding). */
export function usdToIdr(totalUsd: number, rate: number): number {
  return Math.round(totalUsd * rate);
}
