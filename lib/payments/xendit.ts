import "server-only";
import { localRatesEnabled } from "../rates";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { cardSessionRequest, xenditCheckoutOrigin } from "./config";

/** Env-bound wrapper around the pure rule in ./config (unit-tested there). */
export function checkoutOrigin(testRates: boolean) {
  return xenditCheckoutOrigin(
    {
      appUrl: process.env.APP_URL,
      secretKey: process.env.XENDIT_SECRET_KEY_TOKEN,
      webhookVerifyToken: process.env.XENDIT_WEBHOOK_VERIFY_TOKEN,
    },
    { testRates, localRates: localRatesEnabled() },
  );
}

export function validCallback(token: string | null) {
  const secret = process.env.XENDIT_WEBHOOK_VERIFY_TOKEN?.trim();
  if (!secret || !token) return false;
  const expected = Buffer.from(secret);
  const actual = Buffer.from(token);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const sessionSchema = z.object({
  payment_session_id: z.string().min(1),
  reference_id: z.string().min(1),
  session_type: z.literal("PAY"),
  status: z.enum(["ACTIVE", "COMPLETED", "EXPIRED", "CANCELED"]),
  currency: z.literal("IDR"),
  amount: z.number().int().positive(),
  payment_link_url: z.string().nullish(),
  components_sdk_key: z.string().nullish(),
  components_configuration: z
    .object({
      origins: z.array(z.string()).optional(),
      return_url: z.string().optional(),
    })
    .nullish(),
  payment_id: z.string().nullish(),
});

export type Session = z.infer<typeof sessionSchema>;

export const notification = z
  .object({
    event: z.enum([
      "payment_session.completed",
      "payment_session.expired",
      "payment_session.canceled",
    ]),
    data: sessionSchema,
  })
  .refine(
    ({ event, data }) =>
      event === "payment_session." + data.status.toLowerCase(),
  );

/**
 * Loose first pass over any webhook body. Xendit delivers EVERY subscribed
 * event type to the one configured callback URL (payment_token.*, payment.*,
 * …), and a 4xx on those makes Xendit retry up to 6 times — pointless noise.
 * The route uses this to ack unrelated events with 200 and applies the strict
 * `notification` schema only to payment_session.* events.
 */
export const eventEnvelope = z.object({
  event: z.string().min(1),
});

export function isSessionEvent(event: string) {
  return event.startsWith("payment_session.");
}

async function requestSession(path: string, payload?: object) {
  const key = process.env.XENDIT_SECRET_KEY_TOKEN?.trim();
  if (!key) throw new Error("Xendit not configured");
  const response = await fetch("https://api.xendit.co/sessions" + path, {
    method: payload ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + Buffer.from(key + ":").toString("base64"),
      "Content-Type": "application/json",
    },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) {
    // Permanent server-side log: gateway refusals are the one place payment
    // failures originate, and the body carries Xendit's error_code/message.
    console.error("xendit api error", response.status, await response.text());
    throw new Error("Xendit HTTP " + response.status);
  }
  return sessionSchema.parse(await response.json());
}

export function getSession(id: string) {
  return requestSession("/" + encodeURIComponent(id));
}

/**
 * Cancel an ACTIVE session: its components_sdk_key / payment_link_url are
 * invalidated server-side. Called when a live attempt must be closed, so at
 * most one chargeable Xendit checkout exists per booking. Caveat (Xendit):
 * money already in flight when the cancel lands is still received — settle.ts
 * stays idempotent for that race and the payment remains visible for a manual
 * refund.
 */
export function cancelSession(id: string) {
  return requestSession("/" + encodeURIComponent(id) + "/cancel", {});
}

/**
 * Card checkout: a PAYMENT_LINK-mode Payment Session restricted to the CARDS
 * channel. The guest is REDIRECTED to Xendit's hosted checkout to enter their
 * card (the original integration; card data never touches our server). The
 * session entity — and therefore settle.ts / releaseXendit / cancelSession and
 * the payment_session.* webhooks — is unchanged. Return URLs use the browsing
 * origin (from the request, not necessarily APP_URL) so the guest lands back
 * where they were; `checkoutOrigin(APP_URL)` remains the availability gate.
 */
export function createCardSession(
  orderId: string,
  amount: number,
  booking: {
    code: string;
    testRates: boolean;
    contactFirstName: string | null;
    contactLastName: string | null;
    contactEmail: string | null;
    productName: string;
  },
  pageOrigin: string,
) {
  if (!checkoutOrigin(booking.testRates) || !booking.contactFirstName)
    throw new Error("Checkout not configured");
  return requestSession(
    "",
    cardSessionRequest(pageOrigin, orderId, amount, booking),
  );
}

/** Hosted checkout link of an ACTIVE session, host-validated. */
export function checkoutLink(session: Session) {
  if (session.status !== "ACTIVE" || !session.payment_link_url)
    throw new Error("Inactive session");
  const link = new URL(session.payment_link_url);
  if (
    link.protocol !== "https:" ||
    link.username ||
    link.password ||
    !/(^|\.)(xendit\.co|xen\.to)$/.test(link.hostname)
  )
    throw new Error("Unexpected checkout host");
  return link.href;
}
