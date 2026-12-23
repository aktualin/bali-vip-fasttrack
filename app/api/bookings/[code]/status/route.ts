import { prisma } from "@/lib/prisma";

interface Props {
  params: Promise<{ code: string }>;
}

/** Lightweight status endpoint for checkout polling. */
export async function GET(_request: Request, { params }: Props) {
  const { code } = await params;
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    select: {
      status: true,
      voucherCode: true,
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true },
      },
    },
  });

  if (!booking) {
    return Response.json({ error: "Booking not found" }, { status: 404 });
  }

  return Response.json({
    bookingStatus: booking.status,
    paymentStatus: booking.payments[0]?.status ?? null,
    voucherCode: booking.voucherCode,
  });
}
