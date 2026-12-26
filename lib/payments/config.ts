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

/**
 * Whether a gateway-create failure is worth another attempt: the call never
 * got a deterministic refusal (network failure, timeout, 5xx, rate limit).
 * Deterministic rejections (4xx, payload/identity errors) must NOT be retried
 * — the gateway's answer won't change. Each retry reserves its own ledger row
 * with a fresh orderId, so a session/order that DID get created behind a
 * failed call is never bound to a different row.
 */
export function isTransientGatewayError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === "TimeoutError")
    return true; // AbortSignal.timeout
  if (error instanceof TypeError) return true; // fetch network failure
  const message = error instanceof Error ? error.message : "";
  return /^(Xendit|PayPal( auth)?) HTTP (5\d\d|429)$/.test(message);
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

/**
 * PayPal Orders v2 return/cancel URLs. Success returns through the capture
 * route (/api/bookings/<code>/paypal) which settles server-side BEFORE
 * redirecting to the booking page — so a paid guest lands on the invoice
 * receipt, never on the payment page with a "Resume" button. Cancel lands on
 * the booking page (still payable → payment step).
 */
export function paypalReturnUrls(origin: string, code: string) {
  const c = encodeURIComponent(code);
  return {
    returnUrl: origin + "/api/bookings/" + c + "/paypal",
    cancelUrl: origin + "/booking/" + c,
  };
}

export function paypalCheckoutOrigin(
  env: PaypalEnv,
  opts: { testRates: boolean },
): string | null {
  if (opts.testRates && paypalLiveMode(env.mode)) return null;
  if (!env.clientId?.trim() || !env.clientSecret?.trim()) return null;
  return publicHttpsOrigin(env.appUrl);
}

// --- Card checkout: hosted Xendit payment link (redirect) -------------------

export interface CardSessionBooking {
  code: string;
  productName: string;
  contactFirstName: string | null;
  contactLastName: string | null;
  contactEmail: string | null;
}

/**
 * Pure request body for a PAYMENT_LINK-mode, CARDS-only Payment Session: the
 * guest is REDIRECTED to Xendit's hosted checkout to enter their card (the
 * original integration; card data never touches our server). `origin` is the
 * browsing origin (from the request, not necessarily APP_URL) so the
 * success/cancel return URLs bring the guest back to where they were. The
 * server adds Basic auth and POSTs this to /sessions.
 */
export function cardSessionRequest(
  origin: string,
  orderId: string,
  amountIdr: number,
  booking: CardSessionBooking,
) {
  const code = encodeURIComponent(booking.code);
  // Success lands on the Xendit return route, which settles the completed
  // session server-side BEFORE redirecting to the booking receipt — so a paid
  // guest never sees the payment page / "Resume" again. Cancel lands on the
  // booking page (still payable → payment step).
  const successReturnUrl = origin + "/api/bookings/" + code + "/xendit";
  const cancelReturnUrl = origin + "/booking/" + code;
  return {
    reference_id: orderId,
    session_type: "PAY" as const,
    mode: "PAYMENT_LINK" as const,
    allowed_payment_channels: ["CARDS"],
    allow_save_payment_method: "DISABLED" as const,
    capture_method: "AUTOMATIC" as const,
    country: "ID" as const,
    currency: "IDR" as const,
    amount: amountIdr,
    description: booking.productName,
    customer: {
      reference_id: orderId.replace(/[^a-zA-Z0-9]/g, ""),
      type: "INDIVIDUAL" as const,
      email:
        booking.contactEmail && booking.contactEmail.length <= 50
          ? booking.contactEmail
          : undefined,
      individual_detail: {
        given_names: booking.contactFirstName,
        surname: booking.contactLastName ?? undefined,
      },
    },
    success_return_url: successReturnUrl,
    cancel_return_url: cancelReturnUrl,
  };
}
