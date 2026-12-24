import "server-only";
import { localRatesEnabled } from "../rates";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

export function checkoutOrigin(testRates: boolean) {
  if (
    testRates &&
    (!localRatesEnabled() ||
      !process.env.XENDIT_SECRET_KEY_TOKEN?.trim().startsWith("xnd_development_"))
  )
    return null;
  const url = process.env.APP_URL?.trim();
  if (
    !process.env.XENDIT_SECRET_KEY_TOKEN?.trim() ||
    !process.env.XENDIT_WEBHOOK_VERIFY_TOKEN?.trim() ||
    !url ||
    !URL.canParse(url)
  )
    return null;
  const origin = new URL(url);
  return origin.protocol === "https:" && !origin.username && !origin.password
    ? origin.origin
    : null;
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
 * Cancel an ACTIVE session: the payment_link_url is invalidated server-side.
 * Called when the guest switches payment method, so at most one live Xendit
 * link exists per booking. Caveat (Xendit): money already in flight when the
 * cancel lands is still received — settle.ts stays idempotent for that race
 * and the payment remains visible for a manual refund.
 */
export function cancelSession(id: string) {
  return requestSession("/" + encodeURIComponent(id) + "/cancel", {});
}

export function createSession(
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
) {
  const origin = checkoutOrigin(booking.testRates);
  if (!origin || !booking.contactFirstName)
    throw new Error("Checkout not configured");
  const returnUrl = origin + "/booking/" + encodeURIComponent(booking.code);
  return requestSession("", {
    reference_id: orderId,
    session_type: "PAY",
    mode: "PAYMENT_LINK",
    allow_save_payment_method: "DISABLED",
    capture_method: "AUTOMATIC",
    country: "ID",
    currency: "IDR",
    amount,
    description: booking.productName,
    customer: {
      reference_id: orderId.replace(/[^a-zA-Z0-9]/g, ""),
      type: "INDIVIDUAL",
      email:
        booking.contactEmail && booking.contactEmail.length <= 50
          ? booking.contactEmail
          : undefined,
      individual_detail: {
        given_names: booking.contactFirstName,
        surname: booking.contactLastName ?? undefined,
      },
    },
    success_return_url: returnUrl,
    cancel_return_url: returnUrl,
  });
}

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
