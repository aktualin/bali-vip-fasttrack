import { settleSession } from "@/lib/payments/settle";
import { getSession } from "@/lib/payments/xendit";
import { prisma } from "@/lib/prisma";

/**
 * Xendit success_return_url landing (GET, browser redirect back from the
 * hosted checkout). Settles the completed session SERVER-SIDE here — before
 * redirecting to the booking page — so a guest who just paid lands straight on
 * the paid receipt, never on the payment page with a "Resume" button.
 *
 * settleSession is identity-checked (unique orderId/reference_id + bound
 * sessionId) and idempotent: COMPLETED flips the row PAID and the booking
 * PENDING→PAYMENT_PAID at most once; EXPIRED/CANCELED close the row; an ACTIVE
 * session (guest backed out of 3DS) is left untouched so the payment step can
 * still resume it. Callback URLs are UX only — the webhook remains the
 * authoritative status source and converges any race.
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

  const pending = await prisma.payment.findFirst({
    where: {
      booking: { code: bookingCode },
      provider: "XENDIT",
      status: "PENDING",
      sessionId: { not: null },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, orderId: true, sessionId: true },
  });
  if (!pending || !pending.sessionId) return Response.redirect(back, 303);

  try {
    // Xendit can fire the success redirect a beat before the session flips to
    // COMPLETED; poll briefly (bounded) so the guest lands on the paid receipt
    // rather than back on the payment page with a "Resume" button.
    let session = await getSession(pending.sessionId);
    for (let i = 0; i < 8 && session.status === "ACTIVE"; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      session = await getSession(pending.sessionId);
    }
    if (
      session.payment_session_id === pending.sessionId &&
      session.reference_id === pending.orderId
    ) {
      await settleSession(session);
    }
  } catch {
    // Gateway unreachable: the webhook / resume path converges later; the
    // booking page still renders the true current state.
  }
  return Response.redirect(back, 303);
}
