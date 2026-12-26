import {
  arrivalPaymentError,
  arrivalProductFields,
} from "@/lib/arrival-services";
import { generateOrderId } from "@/lib/booking-code";
import { addonCents, serviceCents, usdCents } from "@/lib/booking-pricing";
import { paymentWindowExpired } from "@/lib/checkout";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";
import { isTransientGatewayError } from "@/lib/payments/config";
import {
  approveLink,
  createOrder,
  orderMatches,
  paypalOrigin,
} from "@/lib/payments/paypal";
import {
  collectAndSettle,
  releaseAttempt,
  settleSession,
  supersedeStaleRate,
  type LedgerRow,
} from "@/lib/payments/settle";
import {
  cancelSession,
  checkoutLink,
  createCardSession,
  getSession,
  checkoutOrigin,
} from "@/lib/payments/xendit";
import { prisma } from "@/lib/prisma";
import { catalogScope } from "@/lib/service-scope";
import { z } from "zod";

/**
 * One checkout workflow, two methods (card + PayPal), both hosted redirects.
 *
 * POST { method: "card", amountIdr } | { method: "paypal", amountUsdCents }
 *   card   → Xendit PAYMENT_LINK session (CARDS, IDR); responds {redirectUrl}
 *            (hosted checkout link — the guest enters their card on Xendit).
 *   paypal → PayPal Orders v2 (USD); responds {redirectUrl} (approval link).
 *
 * Transient gateway-create failures (network/timeout/5xx/429) are retried up
 * to MAX_CREATE_TRIES with a fresh ledger row per attempt; deterministic
 * refusals (4xx, payload errors) fail fast.
 *
 * Payment time limit: the guest has 5 minutes from completing the booking form
 * (detailsCompletedAt) to pay. Xendit's session expires_at cannot be < 10 min,
 * so the limit is enforced here: past the deadline the API refuses (410) and
 * cancels the live gateway session so nothing chargeable outlives the window.
 *
 * The database is USD-only: charges derive from the booking total (including
 * add-on snapshots) via the payment's amountUsd. IDR exists only at Xendit
 * charge time (lib/fx) and in the client equality guard — never stored.
 *
 * No-double-pay invariants (lib/payments/settle.ts): at most one PENDING
 * attempt (unique orderId reserved BEFORE any gateway call); the gateway id is
 * bound with a CONDITIONAL update so a row closed mid-create never hands out
 * its key/link; switching method releases the old attempt first; settlement is
 * idempotent and PAID is never downgraded.
 */

const requestSchema = z.discriminatedUnion("method", [
  z.object({
    method: z.literal("card"),
    amountIdr: z.number().int().positive().max(2147483647),
  }),
  z.object({
    method: z.literal("paypal"),
    amountUsdCents: z.number().int().positive().max(99_999_999),
  }),
]);

const BUSY = "Payment is being prepared. Please refresh in a moment.";
const EXPIRED =
  "The payment time limit has expired. This order can no longer be paid.";

function error(message: string, status = 409) {
  return Response.json({ error: message }, { status });
}

const paymentProduct = { select: arrivalProductFields };

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase(), product: { ...catalogScope } },
    include: {
      product: paymentProduct,
      addons: true,
      payments: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!booking) return error("Booking unavailable.", 404);
  if (
    booking.status !== "PENDING" ||
    !booking.detailsCompletedAt ||
    booking.serviceDate <= new Date() ||
    booking.payments.some((p) => p.status === "PAID")
  )
    return error("This booking is not payable.");

  if (!booking.payments.some((p) => p.status === "PENDING")) {
    const reason = arrivalPaymentError(booking);
    if (reason) return error(reason);
  }

  const parsed = requestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return error("Invalid payment request.");
  const provider = parsed.data.method === "card" ? "XENDIT" : "PAYPAL";
  const origin =
    provider === "XENDIT"
      ? checkoutOrigin(booking.testRates)
      : paypalOrigin(booking.testRates);
  if (!origin) return error("Online payment is temporarily unavailable.", 503);
  // Return URLs use the browsing origin, which may differ from APP_URL (a
  // webhook/return host). Derive it from the request.
  const pageOrigin =
    request.headers.get("origin") || new URL(request.url).origin;

  const pending: LedgerRow | undefined = booking.payments.find(
    (p) => p.status === "PENDING",
  );

  // Payment time limit: past the 5-minute window nothing may be charged. Close
  // any live gateway session so no chargeable checkout outlives the window.
  if (paymentWindowExpired(booking.detailsCompletedAt, new Date())) {
    if (pending) await releaseAttempt(pending).catch(() => {});
    return error(EXPIRED, 410);
  }

  // Money is recomputed server-side; a live attempt pins its USD snapshot.
  const recomputedUsdCents =
    serviceCents(booking.product.category, booking, booking) +
    addonCents(booking.addons);
  const chargeUsdCents = pending
    ? usdCents(pending.amountUsd)
    : recomputedUsdCents;
  if (!pending && usdCents(booking.totalUsd) !== recomputedUsdCents)
    return error("The booking total has changed. Refresh before paying.");
  const chargeIdr =
    provider === "XENDIT"
      ? usdToIdr(chargeUsdCents / 100, (await getUsdIdrRate()).rate)
      : null;

  if (provider === "XENDIT") {
    if (
      chargeIdr === null ||
      !Number.isSafeInteger(chargeIdr) ||
      chargeIdr <= 0 ||
      chargeIdr > 2147483647
    )
      return error("Invalid payment amount.");
    if (parsed.data.method === "card" && parsed.data.amountIdr !== chargeIdr)
      return error("The total has changed. Refresh to review the new total.");
  } else if (
    parsed.data.method === "paypal" &&
    parsed.data.amountUsdCents !== chargeUsdCents
  )
    return error("The total has changed. Refresh to review the new total.");

  if (pending) {
    if (pending.provider === provider) {
      const resumed =
        provider === "XENDIT"
          ? await resumeXendit(pending, chargeIdr!)
          : await resumePaypal(pending);
      if (resumed) return resumed;
      // null: a stale husk / stale-rate / wrong-origin session was closed —
      // fall through to a fresh attempt at the current quote.
    } else {
      const released = await releaseAttempt(pending);
      if (released === "busy") return error(BUSY);
      if (released === "failed")
        return error(
          "Could not close your previous checkout. Please try again.",
          502,
        );
    }
    const fresh = await prisma.booking.findUnique({
      where: { id: booking.id },
      select: { status: true },
    });
    if (fresh?.status !== "PENDING") return Response.json({ refresh: true });
  }

  // --- Fresh gateway attempt (retried on transient failures) ---------------
  // Gateway creates are occasionally flaky (network blip, timeout, 5xx).
  // Deterministic refusals fail fast; transient ones are retried with a FRESH
  // ledger row per attempt (fresh orderId, quote re-validated against current
  // booking state) so a session/order that DID get created behind a failed
  // call is never bound to a different row, and a concurrent add-on edit can
  // never slip a stale figure through.
  const MAX_CREATE_TRIES = 3;
  for (let tries = 0; tries < MAX_CREATE_TRIES; tries++) {
    const current =
      tries === 0
        ? booking
        : await prisma.booking.findUnique({
            where: { id: booking.id, product: { ...catalogScope } },
            include: {
              product: paymentProduct,
              addons: true,
            },
          });
    if (!current) return error("Booking unavailable.", 404);
    const freshRecomputed =
      serviceCents(current.product.category, current, current) +
      addonCents(current.addons);
    if (usdCents(current.totalUsd) !== freshRecomputed)
      return error("The booking total has changed. Refresh before paying.");
    const attemptUsdCents = pending ? chargeUsdCents : freshRecomputed;
    const attemptIdr =
      provider === "XENDIT"
        ? usdToIdr(attemptUsdCents / 100, (await getUsdIdrRate()).rate)
        : null;
    if (
      provider === "XENDIT" &&
      parsed.data.method === "card" &&
      parsed.data.amountIdr !== attemptIdr
    )
      return error("The total has changed. Refresh to review the new total.");

    const reason = arrivalPaymentError(current);
    if (reason) return error(reason);
    // Reserve the unique attempt before contacting the gateway.
    const orderId = generateOrderId(
      booking.code,
      booking.payments.length + 1 + tries,
    );
    const attempt = await prisma
      .$transaction(async (tx) => {
        const claimed = await tx.booking.updateMany({
          where: {
            id: booking.id,
            updatedAt: current.updatedAt,
            status: "PENDING",
            detailsCompletedAt: { not: null },
            payments: { none: { status: { in: ["PENDING", "PAID"] } } },
          },
          data: { updatedAt: new Date() },
        });
        if (!claimed.count) return null;
        return tx.payment.create({
          data: {
            bookingId: booking.id,
            provider,
            orderId,
            amountUsd: attemptUsdCents / 100,
          },
        });
      })
      .catch((e) => {
        if (e.code === "P2002") return null;
        throw e;
      });
    if (!attempt) return error("Booking or payment changed. Please refresh.");

    try {
      if (provider === "XENDIT") {
        const session = await createCardSession(
          orderId,
          attemptIdr!,
          booking,
          pageOrigin,
        );
        if (session.reference_id !== orderId || session.amount !== attemptIdr)
          throw new Error("Payment mismatch");
        const redirectUrl = checkoutLink(session);
        const bound = await prisma.payment.updateMany({
          where: { id: attempt.id, status: "PENDING", sessionId: null },
          data: { sessionId: session.payment_session_id },
        });
        if (bound.count !== 1) {
          await cancelSession(session.payment_session_id).catch(() => {});
          return error(BUSY);
        }
        return Response.json({ redirectUrl });
      }
      const order = await createOrder(orderId, attemptUsdCents, booking);
      if (!orderMatches(order, orderId, attemptUsdCents))
        throw new Error("Payment mismatch");
      const redirectUrl = approveLink(order);
      const bound = await prisma.payment.updateMany({
        where: { id: attempt.id, status: "PENDING", sessionId: null },
        data: { sessionId: order.id },
      });
      if (bound.count !== 1) return error(BUSY);
      return Response.json({ redirectUrl });
    } catch (e) {
      console.error("payment create attempt failed", {
        provider,
        orderId,
        error: e instanceof Error ? e.message : String(e),
      });
      await prisma.payment.updateMany({
        where: { id: attempt.id, status: "PENDING", sessionId: null },
        data: { status: "FAILED" },
      });
      if (!isTransientGatewayError(e)) break;
    }
  }
  return error(
    provider === "XENDIT"
      ? "Card checkout could not be opened. Please try again."
      : "PayPal checkout could not be opened. Please try again.",
    502,
  );
}

/**
 * Card resume: re-hand the live hosted link when the quote matches; a legacy
 * embedded (COMPONENTS) session has no hosted link, and a stale-rate session
 * quotes a different IDR — both are provably closed and recreated.
 */
async function resumeXendit(
  pending: LedgerRow,
  quoteIdr: number,
): Promise<Response | null> {
  if (!pending.sessionId) {
    const released = await releaseAttempt(pending);
    if (released === "busy") return error(BUSY);
    if (released === "failed")
      return error("Could not retrieve your payment. Please try again.", 502);
    if (released === "settled") return Response.json({ refresh: true });
    return null;
  }
  try {
    const session = await getSession(pending.sessionId);
    if (
      session.payment_session_id !== pending.sessionId ||
      session.reference_id !== pending.orderId
    )
      return error("Payment details could not be verified.");
    if (session.status === "ACTIVE") {
      if (session.payment_link_url) {
        if (session.amount === quoteIdr)
          return Response.json({ redirectUrl: checkoutLink(session) });
        // Stale rate: kill the old session (confirmed cancel) then recreate.
        const canceled = await cancelSession(pending.sessionId);
        if (canceled.status !== "CANCELED")
          return error(
            "Could not refresh your payment link. Please try again.",
            502,
          );
        await supersedeStaleRate(pending.id);
        return null;
      }
      // Legacy embedded (COMPONENTS) session has no hosted link: release it
      // and fall through to recreate a PAYMENT_LINK session.
      const released = await releaseAttempt(pending);
      if (released === "busy") return error(BUSY);
      if (released === "failed")
        return error(
          "Could not refresh your payment link. Please try again.",
          502,
        );
      if (released === "settled") return Response.json({ refresh: true });
      return null;
    }
    if ((await settleSession(session)) !== "ok")
      return error("Payment status is being verified.");
    return Response.json({ refresh: true });
  } catch {
    return error("Could not retrieve your payment. Please try again.", 502);
  }
}

/** PayPal resume: shared claim → read → capture-if-approved → settle path. */
async function resumePaypal(pending: LedgerRow): Promise<Response | null> {
  if (!pending.sessionId) {
    const released = await releaseAttempt(pending);
    if (released === "busy") return error(BUSY);
    if (released === "failed")
      return error("Could not retrieve your payment. Please try again.", 502);
    if (released === "settled") return Response.json({ refresh: true });
    return null;
  }
  try {
    const outcome = await collectAndSettle({
      id: pending.id,
      orderId: pending.orderId,
      sessionId: pending.sessionId,
      amountUsdCents: usdCents(pending.amountUsd),
    });
    switch (outcome.kind) {
      case "redirect":
        return Response.json({ redirectUrl: outcome.url });
      case "settled":
      case "waiting":
        return Response.json({ refresh: true });
      case "busy":
        return error("Payment status is being verified.");
      case "mismatch":
        return error("Payment details could not be verified.");
      case "unreachable":
        return outcome.phase === "capture"
          ? error("Payment status is being verified.")
          : error("Could not retrieve your payment. Please try again.", 502);
    }
  } catch {
    return error("Could not retrieve your payment. Please try again.", 502);
  }
}
