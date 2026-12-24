import { collectAndSettle } from "@/lib/payments/settle";
import { prisma } from "@/lib/prisma";

/**
 * PayPal return_url landing (GET, browser redirect back from approval with
 * ?token=<orderId>&PayerID=...). Collects the approved order through the
 * shared claim → read → capture → settle path and always answers with a
 * redirect to the booking page — the page renders the outcome (paid /
 * waiting / still payable) and its poll picks up late settles.
 *
 * No-double-pay guard: capture only happens while THIS attempt is the live
 * one (PENDING) AND the booking is still payable — never after any provider
 * settled a payment. collectAndSettle adds the durable layer: a capture
 * claim that is mutually exclusive with method-switch closing, and a
 * deterministic PayPal-Request-Id so even racing duplicates produce exactly
 * one charge.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const bookingCode = code.toUpperCase();
  const back = new URL(
    "/booking/" + encodeURIComponent(bookingCode),
    request.url,
  );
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
    // Every outcome (redirect-worthy, settled, waiting, busy, mismatch,
    // unreachable) lands the guest on the booking page, whose render + poll
    // show the true state; the ledger converges via webhook when needed.
    await collectAndSettle({
      id: payment.id,
      orderId: payment.orderId,
      sessionId: token,
      amountUsdCents: Math.round(Number(payment.amountUsd) * 100),
    });
  } catch {
    // Even a dropped connection after capture converges: the deterministic
    // PayPal-Request-Id makes any later collect charge-free, and the
    // PAYMENT.CAPTURE.COMPLETED webhook settles the ledger. Never blind-retry.
  }
  return Response.redirect(back, 303);
}
