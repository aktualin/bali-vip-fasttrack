import "server-only";
import { prisma } from "@/lib/prisma";
import { orderMatches, type Order } from "./paypal";
import type { Session } from "./xendit";

/**
 * One settlement ledger for every provider.
 *
 * Every entry point is idempotent and never downgrades a PAID payment:
 * transitions are conditional updateMany calls, so duplicate webhooks,
 * out-of-order events, retries, and cross-provider races settle each payment
 * at most once and move the booking PENDING → PAYMENT_PAID at most once.
 * If a stray second provider payment does complete after the booking was
 * already paid (an unavoidable gateway race), its payment row still flips to
 * PAID — visible on the admin booking detail for a manual refund — while the
 * booking itself never transitions twice.
 */

// Xendit: accept only authenticated session events or a direct
// server-to-server read.
export async function settleSession(session: Session) {
  const payment = await prisma.payment.findUnique({
    where: { orderId: session.reference_id },
    select: {
      id: true,
      bookingId: true,
      provider: true,
      sessionId: true,
      amountIdr: true,
    },
  });
  if (!payment || payment.provider !== "XENDIT") return "unknown";
  if (!payment.sessionId) return "retry";
  if (
    payment.sessionId !== session.payment_session_id ||
    payment.amountIdr !== session.amount ||
    session.status === "ACTIVE" ||
    (session.status === "COMPLETED" && !session.payment_id)
  )
    return "mismatch";

  const paid = session.status === "COMPLETED";
  await prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, status: paid ? { not: "PAID" } : "PENDING" },
      data: {
        status: paid
          ? "PAID"
          : session.status === "EXPIRED"
            ? "EXPIRED"
            : "FAILED",
        paidAt: paid ? new Date() : null,
        rawNotification: {
          status: session.status,
          payment_id: session.payment_id ?? null,
        },
      },
    });
    if (paid && updated.count === 1) {
      await tx.booking.updateMany({
        where: { id: payment.bookingId, status: "PENDING" },
        data: { status: "PAYMENT_PAID" },
      });
    }
  });
  return "ok";
}

// PayPal: settle from the authoritative order object — capture response,
// checkout resume read, return-route read, or webhook re-fetch all funnel
// through here. PayPal charges USD (the booking's canonical currency), so
// the recorded amount is the payment's USD snapshot, compared in cents.
export async function settleOrder(order: Order) {
  const payment = await prisma.payment.findUnique({
    where: { sessionId: order.id },
    select: {
      id: true,
      bookingId: true,
      provider: true,
      orderId: true,
      amountUsd: true,
    },
  });
  if (!payment || payment.provider !== "PAYPAL") return "unknown";
  if (
    !orderMatches(
      order,
      payment.orderId,
      Math.round(Number(payment.amountUsd) * 100),
    )
  )
    return "mismatch";

  const capture = order.purchase_units[0]?.payments?.captures?.[0];
  const paid = order.status === "COMPLETED" && capture?.status === "COMPLETED";
  const expired = order.status === "EXPIRED";
  const failed = !paid && !expired && (capture?.status === "DENIED" || order.status === "VOIDED");
  // CREATED / APPROVED / capture still PENDING: nothing final yet — stay PENDING
  // and let the next event (or webhook) settle.
  if (!paid && !expired && !failed) return "ok";

  await prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, status: paid ? { not: "PAID" } : "PENDING" },
      data: {
        status: paid ? "PAID" : expired ? "EXPIRED" : "FAILED",
        paidAt: paid ? new Date() : null,
        rawNotification: {
          order_status: order.status,
          capture_id: capture?.id ?? null,
          capture_status: capture?.status ?? null,
        },
      },
    });
    if (paid && updated.count === 1) {
      await tx.booking.updateMany({
        where: { id: payment.bookingId, status: "PENDING" },
        data: { status: "PAYMENT_PAID" },
      });
    }
  });
  return "ok";
}

/**
 * Close a live attempt because the guest switched payment method. Conditional
 * on PENDING so an attempt that settled meanwhile is never overwritten. The
 * caller must first make the gateway side inert (the payment route cancels
 * Xendit sessions server-side; PayPal orders cannot charge without our
 * capture, which refuses non-PENDING rows).
 */
export async function supersedePayment(paymentId: string, reason: string) {
  await prisma.payment.updateMany({
    where: { id: paymentId, status: "PENDING" },
    data: { status: "FAILED", rawNotification: { superseded: reason } },
  });
}
