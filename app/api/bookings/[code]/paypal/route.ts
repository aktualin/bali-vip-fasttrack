import { collectOrder } from "@/lib/payments/paypal";
import { settleOrder } from "@/lib/payments/settle";
import { prisma } from "@/lib/prisma";

/**
 * PayPal return_url landing (GET, browser redirect back from approval with
 * ?token=<orderId>&PayerID=...). Captures the approved order server-side and
 * always answers with a redirect to the booking page — the page renders the
 * outcome (paid / waiting / still payable) and its poll picks up late settles.
 *
 * No-double-pay guard: capture only happens while THIS attempt is the live
 * one (PENDING) AND the booking is still payable — never after any provider
 * settled a payment. The capture itself is idempotent at the gateway
 * (deterministic PayPal-Request-Id), so double-clicks or a racing duplicate
 * redirect still produce exactly one charge.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const bookingCode = code.toUpperCase();
  const back = new URL("/booking/" + encodeURIComponent(bookingCode), request.url);
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return Response.redirect(back, 303);

  const payment = await prisma.payment.findUnique({
    where: { sessionId: token },
    select: {
      id: true,
      orderId: true,
      provider: true,
      status: true,
      amountUsd: true,
      booking: {
        select: {
          code: true,
          status: true,
          detailsCompletedAt: true,
          serviceDate: true,
          payments: { select: { status: true } },
        },
      },
    },
  });
  if (
    !payment ||
    payment.provider !== "PAYPAL" ||
    payment.booking.code !== bookingCode ||
    payment.status !== "PENDING" ||
    payment.booking.status !== "PENDING" ||
    !payment.booking.detailsCompletedAt ||
    payment.booking.serviceDate <= new Date() ||
    payment.booking.payments.some((p) => p.status === "PAID")
  )
    return Response.redirect(back, 303);

  try {
    const order = await collectOrder({
      orderId: payment.orderId,
      sessionId: token,
      amountUsdCents: Math.round(Number(payment.amountUsd) * 100),
    });
    if (order) await settleOrder(order);
  } catch {
    // A dropped connection after capture still converges: the deterministic
    // PayPal-Request-Id makes any later collect a no-op charge-wise, and the
    // PAYMENT.CAPTURE.COMPLETED webhook settles the ledger. Never blind-retry.
  }
  return Response.redirect(back, 303);
}
