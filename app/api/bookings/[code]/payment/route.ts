import { generateOrderId } from "@/lib/booking-code";
import { getPaymentAdapter } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { passengerBreakdown } from "@/lib/format";

interface Props {
  params: Promise<{ code: string }>;
}

/**
 * Start a payment attempt for a PENDING booking whose details are complete.
 * Creates a Payment row (unique orderId per attempt) and returns the Snap
 * token for the frontend SDK. No auth: possession of the booking code plus
 * completed details is the gate (codes are unguessable crypto random).
 */
export async function POST(_request: Request, { params }: Props) {
  const { code } = await params;
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    include: { payments: { select: { id: true } } },
  });

  if (!booking) {
    return Response.json({ error: "Booking not found" }, { status: 404 });
  }
  if (booking.status !== "PENDING") {
    return Response.json(
      { error: "This booking can no longer be paid" },
      { status: 409 },
    );
  }
  if (!booking.detailsCompletedAt) {
    return Response.json(
      { error: "Complete the booking details first" },
      { status: 400 },
    );
  }

  const adapter = getPaymentAdapter();
  const orderId = generateOrderId(booking.code, booking.payments.length + 1);
  const totalUsd = Number(booking.totalUsd);

  try {
    const created = await adapter.createPayment({
      orderId,
      totalUsd,
      productName: booking.productName,
      breakdownLabel: passengerBreakdown(
        booking.adults,
        booking.children,
        booking.infants,
      ),
      customer: {
        name: booking.contactName,
        email: booking.contactEmail,
        phone: booking.contactPhone,
      },
    });

    await prisma.payment.create({
      data: {
        bookingId: booking.id,
        provider: adapter.provider,
        orderId,
        snapToken: created.token,
        status: "PENDING",
        amountUsd: booking.totalUsd,
        amountIdr:
          created.chargeCurrency === "IDR" ? created.chargeAmount : null,
      },
    });

    return Response.json({
      token: created.token,
      redirectUrl: created.redirectUrl,
      chargeAmount: created.chargeAmount,
      chargeCurrency: created.chargeCurrency,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Payment could not be started";
    return Response.json({ error: message }, { status: 502 });
  }
}
