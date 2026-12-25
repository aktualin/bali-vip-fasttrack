import "server-only";
import { localRatesEnabled } from "../rates";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

import {
  cardSessionRequest,
  componentsSdkKeyOf,
  xenditCheckoutOrigin,
} from "./config";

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
  if (!response.ok) throw new Error("Xendit HTTP " + response.status);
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
 * Card-only embedded checkout: a COMPONENTS-mode Payment Session restricted to
 * the CARDS channel. The guest fills Xendit's hosted card fields inline on our
 * payment page (xendit-components-web SDK) and 3DS runs in the SDK's action
 * modal — no redirect to a hosted checkout. The session entity, and therefore
 * settle.ts and the payment_session.* webhooks, is unchanged from the old
 * hosted-link flow. `components_configuration.origins` must exactly match the
 * origin the guest is BROWSING (the SDK enforces it), so it is taken from the
 * request origin — NOT from APP_URL, which may be a different webhook/return
 * host. `checkoutOrigin(APP_URL)` remains the availability gate (keys + https).
 * The components_sdk_key is handed to the client and NEVER persisted/logged —
 * only the session id is stored (re-fetch the key via GET /sessions/{id}).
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
  billing?: Record<string, string>,
) {
  if (!checkoutOrigin(booking.testRates) || !booking.contactFirstName)
    throw new Error("Checkout not configured");
  return requestSession(
    "",
    cardSessionRequest(pageOrigin, orderId, amount, booking, billing),
  );
}

/** Client SDK key of an ACTIVE embedded session — never logged or stored. */
export function componentsSdkKey(session: Session): string {
  return componentsSdkKeyOf(session);
}
