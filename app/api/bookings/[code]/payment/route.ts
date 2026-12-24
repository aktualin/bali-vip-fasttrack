import { generateOrderId } from "@/lib/booking-code";
import { addonCents, serviceCents, usdCents } from "@/lib/booking-pricing";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";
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
  checkoutOrigin,
  createSession,
  getSession,
} from "@/lib/payments/xendit";
import { prisma } from "@/lib/prisma";
import { catalogScope } from "@/lib/service-scope";
import { z } from "zod";

/**
 * One checkout workflow for every payment method.
 *
 * POST { method: "card", amountIdr } | { method: "paypal", amountUsdCents }
 *   card   → Xendit Payment Session (hosted payment link, charges IDR)
 *   paypal → PayPal Orders v2 (approval link, server-side capture, USD)
 *
 * The database is USD-only: both charges derive from the booking total
 * (including add-on snapshots) via the payment's amountUsd. IDR exists only
 * at Xendit charge time (lib/fx) and in the client-side equality guard below
 * — it is never stored.
 *
 * No-double-pay invariants (enforced with lib/payments/settle.ts):
 *  - a booking carries at most one PENDING attempt; the unique orderId row is
 *    reserved in the database before any gateway call, so concurrent requests
 *    cannot both open a live checkout;
 *  - the gateway id is bound to the row with a CONDITIONAL update — a row
 *    closed while the create call was in flight never hands out its link
 *    (Xendit sessions are then cancelled server-side);
 *  - switching method goes through releaseAttempt: in-flight creates and
 *    captures are waited on (bounded) and the switch fails closed when the
 *    old attempt cannot be provably closed;
 *  - PayPal captures hold a durable claim and use a deterministic
 *    PayPal-Request-Id, so capture-vs-switch is mutually exclusive and
 *    retries never double-charge.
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

function error(message: string, status = 409) {
  return Response.json({ error: message }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase(), product: { ...catalogScope } },
    include: {
      product: { select: { category: true } },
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

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("Invalid payment request.");
  const provider = parsed.data.method === "card" ? "XENDIT" : "PAYPAL";
  const origin =
    provider === "XENDIT"
      ? checkoutOrigin(booking.testRates)
      : paypalOrigin(booking.testRates);
  if (!origin)
    return error("Online payment is temporarily unavailable.", 503);

  const pending: LedgerRow | undefined = booking.payments.find(
    (p) => p.status === "PENDING",
  );
  // Money is recomputed server-side from the booking + add-on snapshots; the
  // stored total must agree before a fresh attempt may charge it. A live
  // attempt pins the USD it was reserved with (edits are refused while an
  // attempt is open), so mid-flight changes never alter an already-shown
  // price. IDR is derived fresh for Xendit at charge time — never stored.
  // The client amount is only an equality guard so a guest never pays a
  // figure different from the one displayed.
  const recomputedUsdCents =
    serviceCents(booking.product.category, booking, booking) +
    addonCents(booking.addons);
  const chargeUsdCents = pending
    ? usdCents(pending.amountUsd)
    : recomputedUsdCents;
  if (!pending && usdCents(booking.totalUsd) !== recomputedUsdCents) {
    return error("The booking total has changed. Refresh before paying.");
  }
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
  ) {
    return error("The total has changed. Refresh to review the new total.");
  }

  if (pending) {
    if (pending.provider === provider) {
      const resumed =
        provider === "XENDIT"
          ? await resumeXendit(pending, chargeIdr!)
          : await resumePaypal(pending);
      if (resumed) return resumed;
      // null: a stale husk or a stale-rate session was closed — fall through
      // to a fresh attempt at the current quote.
    } else {
      // Method switch: releaseAttempt makes the old attempt provably inert
      // (or settles it) before a second chargeable checkout may open.
      const released = await releaseAttempt(pending);
      if (released === "busy") return error(BUSY);
      if (released === "failed")
        return error(
          "Could not close your previous checkout. Please try again.",
          502,
        );
    }
    // Husk closed or attempt settled meanwhile: trust only fresh state.
    const fresh = await prisma.booking.findUnique({
      where: { id: booking.id },
      select: { status: true },
    });
    if (fresh?.status !== "PENDING") return Response.json({ refresh: true });
  }

  // Reserve the unique attempt before contacting the gateway. Concurrent
  // requests with the same booking snapshot cannot both create a live session.
  const orderId = generateOrderId(booking.code, booking.payments.length + 1);
  const attempt = await prisma
    .$transaction(async (tx) => {
      // Claim the same booking version used to quote this payment before an
      // edit in another tab can replace the selected add-ons.
      const claimed = await tx.booking.updateMany({
        where: {
          id: booking.id,
          updatedAt: booking.updatedAt,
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
          amountUsd: chargeUsdCents / 100,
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
      const session = await createSession(orderId, chargeIdr!, booking);
      if (session.reference_id !== orderId || session.amount !== chargeIdr)
        throw new Error("Payment mismatch");
      const redirectUrl = checkoutLink(session);
      // Conditional bind: if the row was closed while the create was in
      // flight (stale-husk escape), never hand the link out — kill it.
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
    const order = await createOrder(orderId, chargeUsdCents, booking);
    if (!orderMatches(order, orderId, chargeUsdCents))
      throw new Error("Payment mismatch");
    const redirectUrl = approveLink(order);
    const bound = await prisma.payment.updateMany({
      where: { id: attempt.id, status: "PENDING", sessionId: null },
      data: { sessionId: order.id },
    });
    // Without the PENDING row no capture can ever run, so an unbound PayPal
    // order is inert — just never hand out its approval link.
    if (bound.count !== 1) return error(BUSY);
    return Response.json({ redirectUrl });
  } catch {
    await prisma.payment.updateMany({
      where: { id: attempt.id, status: "PENDING", sessionId: null },
      data: { status: "FAILED" },
    });
    return error(
      provider === "XENDIT"
        ? "Xendit checkout could not be opened. Please try again."
        : "PayPal checkout could not be opened. Please try again.",
      502,
    );
  }
}

/**
 * Same provider, card: re-open the live session, settle a finished one, or
 * close a stale session-less husk / stale-rate session (null → caller
 * creates a fresh attempt at the current quote).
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
      if (session.amount === quoteIdr)
        return Response.json({ redirectUrl: checkoutLink(session) });
      // Stale rate: the page now quotes a different IDR than this live
      // session would charge. Never send the guest to pay a figure the page
      // no longer shows — kill the old link first (confirmed cancel, same
      // fail-closed discipline as a method switch), then fall through so the
      // caller recreates the attempt at the current quote. A settle that
      // raced in (webhook/other tab) wins: supersede is conditional and the
      // caller re-checks the booking before creating anything.
      const canceled = await cancelSession(pending.sessionId);
      if (canceled.status !== "CANCELED")
        return error(
          "Could not refresh your payment link. Please try again.",
          502,
        );
      await supersedeStaleRate(pending.id);
      return null;
    }
    if ((await settleSession(session)) !== "ok")
      return error("Payment status is being verified.");
    return Response.json({ refresh: true });
  } catch {
    return error("Could not retrieve your payment. Please try again.", 502);
  }
}

/**
 * Same provider, PayPal: collect the live order through the shared
 * claim → read → capture-if-approved → settle path (null → fresh attempt).
 */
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
