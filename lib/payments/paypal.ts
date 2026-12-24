import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";

/**
 * PayPal Orders v2 — self-contained gateway module (mirror of xendit.ts).
 *
 * PayPal charges in USD — the booking's canonical currency. IDR is NOT an
 * option for this account: the API rejects it with CURRENCY_NOT_SUPPORTED
 * (verified against sandbox, 2026-12-25). This is also the more stable
 * choice: a USD order carries no FX-drift between checkout and capture;
 * PayPal converts to IDR for local buyers at its own rate. (Xendit remains
 * the IDR gateway — see lib/fx.)
 *
 * Sandbox by default: PAYPAL_MODE must explicitly say "live" before real
 * money moves.
 *
 * Double-charge discipline (the guest can never be captured twice):
 *  - capture is always server-initiated and only for a PENDING payment row;
 *  - captureOrder sends a deterministic PayPal-Request-Id per attempt, so
 *    retries (double clicks, concurrent returns, webhook races) collapse into
 *    a single charge at the gateway;
 *  - settlement is idempotent (settleOrder in ./settle.ts).
 */

function liveMode() {
  return process.env.PAYPAL_MODE?.trim().toLowerCase() === "live";
}

function apiBase() {
  return liveMode()
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

/**
 * Public HTTPS origin for the return/cancel URLs, or null when PayPal
 * checkout is unavailable: missing credentials, non-https APP_URL, or a
 * test-rate booking while in live mode (test bookings never touch live).
 */
export function paypalOrigin(testRates: boolean) {
  if (testRates && liveMode()) return null;
  const url = process.env.APP_URL?.trim();
  if (
    !process.env.PAYPAL_CLIENT_ID?.trim() ||
    !process.env.PAYPAL_CLIENT_SECRET_KEY?.trim() ||
    !url ||
    !URL.canParse(url)
  )
    return null;
  const origin = new URL(url);
  return origin.protocol === "https:" && !origin.username && !origin.password
    ? origin.origin
    : null;
}

// --- OAuth2 client credentials, cached in-process, single-flight refresh ---

let tokenCache: { token: string; expiresAt: number } | null = null;
let tokenFlight: Promise<string> | null = null;

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
});

async function fetchToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const secret = process.env.PAYPAL_CLIENT_SECRET_KEY?.trim();
  if (!clientId || !secret) throw new Error("PayPal not configured");
  const response = await fetch(apiBase() + "/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization:
        "Basic " + Buffer.from(clientId + ":" + secret).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new Error("PayPal auth HTTP " + response.status);
  const token = tokenSchema.parse(await response.json());
  // Refresh a minute early so in-flight calls never carry a dead token.
  tokenCache = {
    token: token.access_token,
    expiresAt: Date.now() + (token.expires_in - 60) * 1000,
  };
  return token.access_token;
}

function accessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now())
    return Promise.resolve(tokenCache.token);
  tokenFlight ??= fetchToken().finally(() => {
    tokenFlight = null;
  });
  return tokenFlight;
}

// --- Orders v2 ---

const orderStatusSchema = z.enum([
  "CREATED",
  "SAVED",
  "APPROVED",
  "VOIDED",
  "COMPLETED",
  "PAYER_ACTION_REQUIRED",
  "EXPIRED",
]);

const linksSchema = z
  .array(z.object({ href: z.string(), rel: z.string() }))
  .default([]);

const captureSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PENDING", "COMPLETED", "DENIED"]),
});

// Full order as returned by GET / capture. Amounts are USD strings with two
// decimals ("174.00").
const orderSchema = z.object({
  id: z.string().min(1),
  intent: z.literal("CAPTURE"),
  status: orderStatusSchema,
  purchase_units: z
    .array(
      z.object({
        custom_id: z.string().nullish(),
        amount: z.object({
          currency_code: z.string().length(3),
          value: z.string().regex(/^\d+(\.\d{1,2})?$/),
        }),
        payments: z
          .object({ captures: z.array(captureSchema).min(1) })
          .nullish(),
      }),
    )
    .min(1),
  links: linksSchema,
});

// POST /v2/checkout/orders answers with a reduced object (id/status/links,
// no purchase_units) — the authoritative full order is re-read afterwards.
const createdOrderSchema = z.object({
  id: z.string().min(1),
  status: orderStatusSchema,
  links: linksSchema,
});

export type Order = z.infer<typeof orderSchema>;

async function request(
  path: string,
  init?: { method?: string; body?: object; requestId?: string },
): Promise<unknown> {
  const response = await fetch(apiBase() + path, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: "Bearer " + (await accessToken()),
      "Content-Type": "application/json",
      ...(init?.requestId ? { "PayPal-Request-Id": init.requestId } : {}),
    },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new Error("PayPal HTTP " + response.status);
  return response.json();
}

export async function getOrder(id: string): Promise<Order> {
  return orderSchema.parse(
    await request("/v2/checkout/orders/" + encodeURIComponent(id)),
  );
}

export async function createOrder(
  orderId: string,
  amountUsdCents: number,
  booking: { code: string; testRates: boolean; productName: string },
): Promise<Order> {
  const origin = paypalOrigin(booking.testRates);
  if (!origin) throw new Error("Checkout not configured");
  if (!Number.isSafeInteger(amountUsdCents) || amountUsdCents <= 0)
    throw new Error("Invalid payment amount");
  const created = createdOrderSchema.parse(
    await request("/v2/checkout/orders", {
      method: "POST",
      body: {
        intent: "CAPTURE",
        payment_source: {
          paypal: {
            experience_context: {
              brand_name: "Bali VIP Fasttrack",
              user_action: "PAY_NOW",
              shipping_preference: "NO_SHIPPING",
              // Server route captures on return; the booking page is the
              // cancel landing. Both are UX only — state comes from settle.
              return_url:
                origin +
                "/api/bookings/" +
                encodeURIComponent(booking.code) +
                "/paypal",
              cancel_url:
                origin + "/booking/" + encodeURIComponent(booking.code),
            },
          },
        },
        purchase_units: [
          {
            custom_id: orderId,
            description: booking.productName.slice(0, 120),
            amount: {
              currency_code: "USD",
              value: (amountUsdCents / 100).toFixed(2),
            },
          },
        ],
      },
    }),
  );
  // Authoritative re-read: the create response omits purchase_units, and
  // every consumer (verify, approve link, settle) works from full orders.
  return getOrder(created.id);
}

/** Deterministic per attempt: every retry of one attempt shares one charge. */
function captureRequestId(orderId: string) {
  const hex = createHash("sha256")
    .update("bvf:paypal:capture:" + orderId)
    .digest("hex");
  return (
    hex.slice(0, 8) +
    "-" +
    hex.slice(8, 12) +
    "-" +
    hex.slice(12, 16) +
    "-" +
    hex.slice(16, 20) +
    "-" +
    hex.slice(20, 32)
  );
}

export async function captureOrder(order: Order, orderId: string) {
  return orderSchema.parse(
    await request(
      "/v2/checkout/orders/" + encodeURIComponent(order.id) + "/capture",
      { method: "POST", body: {}, requestId: captureRequestId(orderId) },
    ),
  );
}

/** True when the order is exactly the charge we recorded for this attempt. */
export function orderMatches(
  order: Order,
  orderId: string,
  amountUsdCents: number,
) {
  const unit = order.purchase_units[0];
  return (
    unit?.custom_id === orderId &&
    unit.amount.currency_code === "USD" &&
    Math.round(Number(unit.amount.value) * 100) === amountUsdCents
  );
}

/**
 * Bring a live attempt to its authoritative state: fetch the order, capture
 * it when the guest already approved, return the result for settleOrder.
 * Null means the order is not the recorded charge (mismatch — never settle).
 * Shared by the checkout resume path and the PayPal return route so both
 * collect through one code path.
 */
export async function collectOrder(payment: {
  orderId: string;
  sessionId: string;
  amountUsdCents: number;
}) {
  const order = await getOrder(payment.sessionId);
  if (!orderMatches(order, payment.orderId, payment.amountUsdCents))
    return null;
  if (order.status === "APPROVED") return captureOrder(order, payment.orderId);
  return order;
}

/** Guest approval URL, host-validated like Xendit's checkout link. */
export function approveLink(order: Order) {
  if (
    order.status !== "CREATED" &&
    order.status !== "APPROVED" &&
    order.status !== "PAYER_ACTION_REQUIRED"
  )
    throw new Error("Inactive order");
  const link = order.links.find(
    (entry) => entry.rel === "payer-action" || entry.rel === "approve",
  );
  if (!link) throw new Error("No approval link");
  const url = new URL(link.href);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !/(^|\.)(paypal\.com|paypal\.us)$/.test(url.hostname)
  )
    throw new Error("Unexpected checkout host");
  return url.href;
}

// --- Webhooks ---

const webhookEventSchema = z.object({
  id: z.string().min(1),
  event_type: z.string().min(1),
  resource: z.record(z.string(), z.unknown()),
});

export type WebhookEvent = z.infer<typeof webhookEventSchema>;

/**
 * Verify a webhook really came from PayPal by echoing it back to the
 * verify-webhook-signature API (PayPal's only supported server-side check).
 * Returns null on any doubt — including when PAYPAL_WEBHOOK_ID is unset — so
 * the endpoint fails safe: an unverifiable event never touches the database.
 */
export async function verifyWebhook(
  headers: Headers,
  rawBody: string,
): Promise<WebhookEvent | null> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  if (!webhookId) return null;
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return null;
  }
  const parsed = webhookEventSchema.safeParse(body);
  if (!parsed.success) return null;
  const response = await fetch(
    apiBase() + "/v1/notifications/verify-webhook-signature",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + (await accessToken()),
        "Content-Type": "application/json",
      },
      // webhook_event must be echoed exactly as received.
      body: JSON.stringify({
        auth_algo: headers.get("paypal-auth-algo"),
        cert_url: headers.get("paypal-cert-url"),
        transmission_id: headers.get("paypal-transmission-id"),
        transmission_sig: headers.get("paypal-transmission-sig"),
        transmission_time: headers.get("paypal-transmission-time"),
        webhook_id: webhookId,
        webhook_event: body,
      }),
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
      redirect: "error",
    },
  ).catch(() => null);
  if (!response?.ok) return null;
  const verdict = (await response.json().catch(() => null)) as {
    verification_status?: unknown;
  } | null;
  return verdict?.verification_status === "SUCCESS" ? parsed.data : null;
}

/** The order id a capture webhook resource points at — what we settle by. */
export function relatedOrderId(event: WebhookEvent): string | null {
  const supplementary = event.resource.supplementary_data as
    | { related_ids?: { order_id?: unknown } }
    | undefined;
  const orderId = supplementary?.related_ids?.order_id;
  return typeof orderId === "string" && orderId ? orderId : null;
}
