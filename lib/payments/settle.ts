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
