"use server";

import { redirect } from "next/navigation";

import { mockPaymentsAllowed } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

/**
 * Settle a MOCK payment exactly like the Midtrans webhook would:
 * Payment status + paidAt, then Booking PENDING → PAYMENT_PAID on success.
 * Development-only; refuses to run in production builds.
 */
export async function settleMockPayment(
  orderId: string,
  outcome: "PAID" | "FAILED",
): Promise<void> {
  if (!mockPaymentsAllowed()) {
    throw new Error("Mock payments are disabled in this environment");
  }

  const payment = await prisma.payment.findUnique({
    where: { orderId },
    include: { booking: { select: { id: true, code: true, status: true } } },
  });
  if (!payment || payment.provider !== "MOCK") {
    redirect("/cek-booking");
  }

  if (payment.status !== "PAID") {
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: outcome,
        paidAt: outcome === "PAID" ? new Date() : payment.paidAt,
        rawNotification: { provider: "MOCK", outcome },
      },
    });
  }
  if (outcome === "PAID" && payment.booking.status === "PENDING") {
    await prisma.booking.update({
      where: { id: payment.booking.id },
      data: { status: "PAYMENT_PAID" },
    });
  }

  redirect(`/booking/${payment.booking.code}`);
}
