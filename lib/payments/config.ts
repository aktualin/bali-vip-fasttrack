/**
 * Pure gateway-availability rules — no `server-only`, no `process.env` reads:
 * callers pass the env values in explicitly so the whole decision matrix is
 * unit-testable (tests/gateway-config.test.ts). lib/payments/xendit.ts and
 * lib/payments/paypal.ts wrap these with the real environment.
 *
 * The rules are deliberately strict: only a public https origin qualifies
 * (the gateways send the guest's browser back to it, and Xendit requires
 * https callbacks even in dev). Local development therefore runs through a
 * tunnel (cloudflared/ngrok) with APP_URL set to the tunnel URL —
 * http://localhost never enables online checkout.
 */

export interface XenditEnv {
  appUrl?: string | null;
  secretKey?: string | null;
  webhookVerifyToken?: string | null;
}

export interface PaypalEnv {
  appUrl?: string | null;
  clientId?: string | null;
  clientSecret?: string | null;
  mode?: string | null;
}

/** PAYPAL_MODE must explicitly say "live" before real money moves. */
export function paypalLiveMode(mode?: string | null): boolean {
  return mode?.trim().toLowerCase() === "live";
}

/** Public https origin with no embedded credentials, or null. */
function publicHttpsOrigin(appUrl?: string | null): string | null {
  const url = appUrl?.trim();
  if (!url || !URL.canParse(url)) return null;
  const origin = new URL(url);
  return origin.protocol === "https:" && !origin.username && !origin.password
    ? origin.origin
    : null;
}

export function xenditCheckoutOrigin(
  env: XenditEnv,
  opts: { testRates: boolean; localRates: boolean },
): string | null {
  // Test-rate bookings only charge in the local test scenario: local DB plus
  // a Xendit DEVELOPMENT key. Never mix test rates with live credentials.
  if (
    opts.testRates &&
    (!opts.localRates ||
      !env.secretKey?.trim().startsWith("xnd_development_"))
  )
    return null;
  if (!env.secretKey?.trim() || !env.webhookVerifyToken?.trim()) return null;
  return publicHttpsOrigin(env.appUrl);
}

export function paypalCheckoutOrigin(
  env: PaypalEnv,
  opts: { testRates: boolean },
): string | null {
  if (opts.testRates && paypalLiveMode(env.mode)) return null;
  if (!env.clientId?.trim() || !env.clientSecret?.trim()) return null;
  return publicHttpsOrigin(env.appUrl);
}
