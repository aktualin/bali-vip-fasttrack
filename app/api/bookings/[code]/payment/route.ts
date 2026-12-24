import { generateOrderId } from "@/lib/booking-code";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";
import {
  checkoutLink,
  checkoutOrigin,
  createSession,
  getSession,
} from "@/lib/payments/xendit";
import { settleSession } from "@/lib/payments/settle";
import { prisma } from "@/lib/prisma";

function error(message: string, status = 409) {
  return Response.json({ error: message }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  // Payable categories: airport services and car rental (both guest-booked).
  const booking = await prisma.booking.findUnique({
    where: {
      code: code.toUpperCase(),
      product: {
        isActive: true,
        category: { in: ["AIRPORT_SERVICE", "CAR_RENTAL"] },
      },
    },
    include: { payments: { orderBy: { createdAt: "desc" } } },
  });
  if (!booking) return error("Booking unavailable.", 404);
  if (
    booking.status !== "PENDING" ||
    !booking.detailsCompletedAt ||
    booking.serviceDate <= new Date() ||
    booking.payments.some((p) => p.status === "PAID")
  )
    return error("This booking is not payable.");
  if (!checkoutOrigin(booking.testRates))
    return error("Online payment is temporarily unavailable.", 503);

  const pending = booking.payments.find((p) => p.status === "PENDING");
  const body = await request.json().catch(() => null);
  const amount =
    pending?.amountIdr ??
    usdToIdr(Number(booking.totalUsd), (await getUsdIdrRate()).rate);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 2147483647)
    return error("Invalid payment amount.");
  if (body?.amountIdr !== amount)
    return error("The total has changed. Refresh to review the new total.");

  if (pending) {
    if (pending.provider !== "XENDIT" || !pending.sessionId)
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

  // Reserve the unique attempt before contacting Xendit. Concurrent requests
  // with the same booking snapshot cannot both create a hosted session.
  const orderId = generateOrderId(booking.code, booking.payments.length + 1);
  const attempt = await prisma.payment
    .create({
      data: {
        bookingId: booking.id,
        provider: "XENDIT",
        orderId,
        amountUsd: booking.totalUsd,
        amountIdr: amount,
      },
    })
    .catch((e) => {
      if (e.code === "P2002") return null;
      throw e;
    });
  if (!attempt) return error("Payment is already starting. Please refresh.");
  try {
    const session = await createSession(orderId, amount, booking);
    if (session.reference_id !== orderId || session.amount !== amount)
      throw new Error("Payment mismatch");
    const redirectUrl = checkoutLink(session);
    await prisma.payment.update({
      where: { id: attempt.id },
      data: { sessionId: session.payment_session_id },
    });
    return Response.json({ redirectUrl });
  } catch {
    await prisma.payment.updateMany({
      where: { id: attempt.id, status: "PENDING", sessionId: null },
      data: { status: "FAILED" },
    });
    return error("Xendit checkout could not be opened. Please try again.", 502);
  }
}
