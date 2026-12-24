import { generateOrderId } from "@/lib/booking-code";
import { addonCents, serviceCents, usdCents } from "@/lib/booking-pricing";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";
import type { Prisma } from "@/lib/generated/prisma/client";
import {
  approveLink,
  collectOrder,
  createOrder,
  getOrder,
  orderMatches,
  paypalOrigin,
} from "@/lib/payments/paypal";
import {
  settleOrder,
  settleSession,
  supersedePayment,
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
 * Both amounts always cover the full booking total including add-on
 * snapshots — money is derived server-side from the stored booking, never
 * from client totals (the client amount is only an equality guard against
 * stale renders).
 *
 * No-double-pay invariants:
 *  - a booking carries at most one PENDING attempt; the unique orderId row is
 *    reserved in the database before any gateway call, so concurrent requests
 *    cannot both open a live checkout;
 *  - switching method first makes the old attempt provably inert — a Xendit
 *    session is cancelled server-side (fail-closed when that cannot be
 *    confirmed), a PayPal order is closed on our ledger (it can never charge
 *    without our capture, and capture refuses non-PENDING rows);
 *  - an attempt that settled meanwhile is settled, never superseded.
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

interface PaymentRow {
  id: string;
  provider: "XENDIT" | "MIDTRANS" | "PAYPAL" | "MOCK";
  orderId: string;
  sessionId: string | null;
  amountUsd: Prisma.Decimal;
  amountIdr: number | null;
}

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

  const pending: PaymentRow | undefined = booking.payments.find(
    (p) => p.status === "PENDING",
  );
  const chargeUsdCents =
    serviceCents(booking.product.category, booking, booking) +
    addonCents(booking.addons);
  if (
    usdCents(booking.totalUsd) !== chargeUsdCents ||
    (pending && usdCents(pending.amountUsd) !== chargeUsdCents)
  ) {
    return error("The booking total has changed. Refresh before paying.");
  }
  const chargeIdr =
    provider === "XENDIT"
      ? pending?.provider === "XENDIT" && pending.amountIdr !== null
        ? pending.amountIdr
        : usdToIdr(chargeUsdCents / 100, (await getUsdIdrRate()).rate)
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
      return provider === "XENDIT"
        ? resumeXendit(pending, chargeIdr!)
        : resumePaypal(pending);
    }
    // Method switch: close the live attempt first. The releases may discover
    // it was actually paid — re-check the booking before opening a new one.
    const released =
      pending.provider === "XENDIT"
        ? await releaseXendit(pending)
        : pending.provider === "PAYPAL"
          ? await releasePaypal(pending)
          : await releaseLegacy(pending);
    if (!released)
      return error(
        "Could not close your previous checkout. Please try again.",
        502,
      );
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
          amountIdr: chargeIdr,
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
      await prisma.payment.update({
        where: { id: attempt.id },
        data: { sessionId: session.payment_session_id },
      });
      return Response.json({ redirectUrl });
    }
    const order = await createOrder(orderId, chargeUsdCents, booking);
    if (!orderMatches(order, orderId, chargeUsdCents))
      throw new Error("Payment mismatch");
    const redirectUrl = approveLink(order);
    await prisma.payment.update({
      where: { id: attempt.id },
      data: { sessionId: order.id },
    });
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

/** Same provider, attempt still live: hand back its hosted checkout again. */
async function resumeXendit(pending: PaymentRow, amount: number) {
  if (!pending.sessionId)
    return error("Payment is being prepared. Please refresh in a moment.");
  try {
    const session = await getSession(pending.sessionId);
    if (
      session.payment_session_id !== pending.sessionId ||
      session.reference_id !== pending.orderId ||
      session.amount !== amount
    )
      return error("Payment details could not be verified.");
    if (session.status === "ACTIVE")
      return Response.json({ redirectUrl: checkoutLink(session) });
    if ((await settleSession(session)) !== "ok")
      return error("Payment status is being verified.");
    return Response.json({ refresh: true });
  } catch {
    return error("Could not retrieve your payment. Please try again.", 502);
  }
}

/**
 * Same provider, attempt still live: re-open the approval link, or — when the
 * guest already approved — capture now through the same collect+settle path
 * the return route uses.
 */
async function resumePaypal(pending: PaymentRow) {
  if (!pending.sessionId)
    return error("Payment is being prepared. Please refresh in a moment.");
  try {
    const order = await collectOrder({
      orderId: pending.orderId,
      sessionId: pending.sessionId,
      amountUsdCents: usdCents(pending.amountUsd),
    });
    if (!order) return error("Payment details could not be verified.");
    const captured = order.purchase_units[0]?.payments?.captures?.[0];
    if (
      !captured &&
      (order.status === "CREATED" ||
        order.status === "APPROVED" ||
        order.status === "PAYER_ACTION_REQUIRED")
    )
      return Response.json({ redirectUrl: approveLink(order) });
    if ((await settleOrder(order)) !== "ok")
      return error("Payment status is being verified.");
    return Response.json({ refresh: true });
  } catch {
    return error("Could not retrieve your payment. Please try again.", 502);
  }
}

/**
 * Switching away from card: the hosted Xendit link must be provably dead
 * before a second chargeable checkout may open. Fail-closed — on any doubt
 * the switch is refused and the guest retries.
 */
async function releaseXendit(pending: PaymentRow) {
  if (!pending.sessionId) {
    // The attempt never received a session (creation failed mid-flight).
    await supersedePayment(pending.id, "switched-method");
    return true;
  }
  try {
    const session = await getSession(pending.sessionId);
    if (session.status === "COMPLETED") {
      // Paid in another tab meanwhile: settle instead of switching.
      return (await settleSession(session)) === "ok";
    }
    if (session.status === "ACTIVE") {
      const canceled = await cancelSession(session.payment_session_id);
      if (canceled.status !== "CANCELED") return false;
    }
    // EXPIRED / CANCELED sessions are already inert.
    await supersedePayment(pending.id, "switched-method");
    return true;
  } catch {
    return false;
  }
}

/**
 * Switching away from PayPal: an order can only charge via our capture, which
 * requires a PENDING row — closing the row therefore makes it inert. Still
 * check for completion first in case a capture or webhook beat the switch.
 */
async function releasePaypal(pending: PaymentRow) {
  if (pending.sessionId) {
    try {
      const order = await getOrder(pending.sessionId);
      if (
        orderMatches(order, pending.orderId, usdCents(pending.amountUsd)) &&
        order.status === "COMPLETED"
      )
        return (await settleOrder(order)) === "ok";
    } catch {
      // PayPal unreachable: closing locally is still safe.
    }
  }
  await supersedePayment(pending.id, "switched-method");
  return true;
}

/** Stale MIDTRANS/MOCK rows from disabled legacy gateways: close and move on. */
async function releaseLegacy(pending: PaymentRow) {
  await supersedePayment(pending.id, "switched-method");
  return true;
}
