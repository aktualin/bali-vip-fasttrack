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

// --- Card-only embedded (COMPONENTS) checkout -------------------------------

export interface CardSessionBooking {
  code: string;
  productName: string;
  contactFirstName: string | null;
  contactLastName: string | null;
  contactEmail: string | null;
}

/**
 * Pure request body for a COMPONENTS-mode, CARDS-only Payment Session. The
 * guest fills Xendit's hosted card fields inline on our page; `origins` must
 * exactly match the origin the guest BROWSES (passed in from the request —
 * not necessarily APP_URL, which may be a separate webhook/return host) or the
 * SDK refuses to load, and `return_url` brings redirect channels back to the
 * booking. The server adds Basic auth and POSTs this to /sessions.
 */
export function cardSessionRequest(
  origin: string,
  orderId: string,
  amountIdr: number,
  booking: CardSessionBooking,
  billing?: Record<string, string>,
) {
  const returnUrl = origin + "/booking/" + encodeURIComponent(booking.code);
  return {
    reference_id: orderId,
    session_type: "PAY" as const,
    mode: "COMPONENTS" as const,
    components_configuration: { origins: [origin], return_url: returnUrl },
    allowed_payment_channels: ["CARDS"],
    allow_save_payment_method: "DISABLED" as const,
    capture_method: "AUTOMATIC" as const,
    country: "ID" as const,
    currency: "IDR" as const,
    amount: amountIdr,
    description: booking.productName,
    // Guest-entered billing address (AVS); Xendit metadata values must be
    // strings, so serialize the address object.
    ...(billing && Object.values(billing).some(Boolean)
      ? { metadata: { billing_address: JSON.stringify(billing) } }
      : {}),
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
  };
}

/**
 * The client SDK key of an ACTIVE embedded session. Never persisted/logged —
 * only the session id is stored; the key is re-fetched via GET /sessions/{id}.
 */
export function componentsSdkKeyOf(session: {
  status: string;
  components_sdk_key?: string | null;
}): string {
  if (session.status !== "ACTIVE" || !session.components_sdk_key)
    throw new Error("Inactive session");
  return session.components_sdk_key;
}
