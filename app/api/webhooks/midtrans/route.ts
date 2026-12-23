import { Prisma } from "@/lib/generated/prisma/client";
import { getPaymentAdapter } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

/**
 * Midtrans payment notification webhook.
 *
 * Configure in the Midtrans dashboard (Configuration → Webhook):
 *   https://<your-domain>/api/webhooks/midtrans   (POST)
 *
 * Security: every notification is verified offline with Midtrans' signature
 * rule sha512(order_id + status_code + gross_amount + server_key) before
 * touching the database. Processing is idempotent — repeated notifications
 * for an already-PAID payment are acknowledged without side effects.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const adapter = getPaymentAdapter("midtrans");

  if (!adapter.verifyNotification(body)) {
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  const { orderId, status, raw } = adapter.parseNotification(body);
  if (!orderId) {
    return Response.json({ error: "Missing order_id" }, { status: 400 });
  }

  const payment = await prisma.payment.findUnique({
    where: { orderId },
    include: { booking: { select: { id: true, status: true } } },
  });
  if (!payment) {
    // Unknown order — acknowledge so Midtrans stops retrying.
    return Response.json({ ignored: true, reason: "unknown order_id" });
  }

  // Idempotent: never downgrade an already-PAID payment.
  if (payment.status !== "PAID") {
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status,
        rawNotification: raw as Prisma.InputJsonValue,
        paidAt: status === "PAID" ? new Date() : payment.paidAt,
      },
    });
  }

  // A settled payment moves the booking PENDING → PAYMENT_PAID (once).
  if (status === "PAID" && payment.booking.status === "PENDING") {
    await prisma.booking.update({
      where: { id: payment.booking.id },
      data: { status: "PAYMENT_PAID" },
    });
  }

  return Response.json({ ok: true });
}
