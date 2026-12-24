import "server-only";
import { prisma } from "@/lib/prisma";
import type { Session } from "./xendit";

// Accept only authenticated session events or a direct server-to-server read.
export async function settleSession(session: Session) {
  const payment = await prisma.payment.findUnique({
    where: { orderId: session.reference_id },
    select: {
      id: true,
      bookingId: true,
      provider: true,
      sessionId: true,
    },
  });
  if (!payment || payment.provider !== "XENDIT") return "unknown";
  if (!payment.sessionId) return "retry";
  // Identity is the integrity guard: the session id is secret and bound to the
  // unique orderId. The IDR amount is not stored (USD-only money), so a rate
  // move since quoting must never reject a payment Xendit already completed.
  if (
    payment.sessionId !== session.payment_session_id ||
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
