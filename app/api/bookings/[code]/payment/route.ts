import { generateOrderId } from "@/lib/booking-code";
import { addonCents, serviceCents, usdCents } from "@/lib/booking-pricing";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";
import {
  releaseAttempt,
  settleSession,
  supersedeStaleRate,
  type LedgerRow,
} from "@/lib/payments/settle";
import {
  cancelSession,
  componentsSdkKey,
  createCardSession,
  getSession,
  checkoutOrigin,
} from "@/lib/payments/xendit";
import { prisma } from "@/lib/prisma";
import { catalogScope } from "@/lib/service-scope";
import { z } from "zod";

/**
 * Card-only checkout workflow (target guests pay by international card).
 *
 * POST { method: "card", amountIdr }
 *   → Xendit COMPONENTS-mode Payment Session restricted to CARDS. The response
 *     carries `sdkKey` (the session's components_sdk_key); the guest fills
 *     Xendit's hosted card fields inline on /booking/[code]/payments via the
 *     xendit-components-web SDK, and 3DS runs in the SDK's action modal.
 *
 * PayPal is retired from checkout (the module/ledger paths remain only for
 * historical rows and admin refunds); a paypal request is refused.
 *
 * The database is USD-only: the charge derives from the booking total
 * (including add-on snapshots) via the payment's amountUsd. IDR exists only at
 * Xendit charge time (lib/fx) and in the client-side equality guard below — it
 * is never stored.
 *
 * No-double-pay invariants (enforced with lib/payments/settle.ts):
 *  - a booking carries at most one PENDING attempt; the unique orderId row is
 *    reserved in the database before any gateway call, so concurrent requests
 *    cannot both open a live checkout;
 *  - the gateway id is bound to the row with a CONDITIONAL update — a row
 *    closed while the create call was in flight never hands out its SDK key
 *    (Xendit sessions are then cancelled server-side);
 *  - a live attempt of another provider (legacy PayPal) is released through
 *    releaseAttempt before a card checkout opens;
 *  - settlement is idempotent (settleSession); PAID is never downgraded.
 */

const requestSchema = z.object({
  method: z.literal("card"),
  amountIdr: z.number().int().positive().max(2147483647),
});

const BUSY = "Payment is being prepared. Please refresh in a moment.";

function error(message: string, status = 409) {
  return Response.json({ error: message }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase(), product: { ...catalogScope } },
    include: {
      product: { select: { category: true } },
      addons: true,
      payments: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!booking) return error("Booking unavailable.", 404);
  if (
    booking.status !== "PENDING" ||
    !booking.detailsCompletedAt ||
    booking.serviceDate <= new Date() ||
    booking.payments.some((p) => p.status === "PAID")
  )
    return error("This booking is not payable.");

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return error("Only card payment is available.", 503);
  const origin = checkoutOrigin(booking.testRates);
  if (!origin)
    return error("Online payment is temporarily unavailable.", 503);
  // The embedded SDK requires components_configuration.origins to exactly match
  // the origin the guest is BROWSING, which may differ from APP_URL (e.g. a
  // webhook/return host). Derive it from the request, not from APP_URL.
  const pageOrigin =
    request.headers.get("origin") || new URL(request.url).origin;

  const pending: LedgerRow | undefined = booking.payments.find(
    (p) => p.status === "PENDING",
  );
  // Money is recomputed server-side from the booking + add-on snapshots; the
  // stored total must agree before a fresh attempt may charge it. A live
  // attempt pins the USD it was reserved with (edits are refused while an
  // attempt is open), so mid-flight changes never alter an already-shown
  // price. IDR is derived fresh for Xendit at charge time — never stored.
  // The client amount is only an equality guard so a guest never pays a
  // figure different from the one displayed.
  const recomputedUsdCents =
    serviceCents(booking.product.category, booking, booking) +
    addonCents(booking.addons);
  const chargeUsdCents = pending
    ? usdCents(pending.amountUsd)
    : recomputedUsdCents;
  if (!pending && usdCents(booking.totalUsd) !== recomputedUsdCents)
    return error("The booking total has changed. Refresh before paying.");
  const chargeIdr = usdToIdr(chargeUsdCents / 100, (await getUsdIdrRate()).rate);
  if (
    chargeIdr === null ||
    !Number.isSafeInteger(chargeIdr) ||
    chargeIdr <= 0 ||
    chargeIdr > 2147483647
  )
    return error("Invalid payment amount.");
  if (parsed.data.amountIdr !== chargeIdr)
    return error("The total has changed. Refresh to review the new total.");

  if (pending) {
    if (pending.provider === "XENDIT") {
      const resumed = await resumeXendit(pending, chargeIdr, pageOrigin);
      if (resumed) return resumed;
      // null: a stale husk or a stale-rate session was closed — fall through
      // to a fresh attempt at the current quote.
    } else {
      // Legacy attempt of another provider: releaseAttempt makes it provably
      // inert (or settles it) before a chargeable card checkout may open.
      const released = await releaseAttempt(pending);
      if (released === "busy") return error(BUSY);
      if (released === "failed")
        return error(
          "Could not close your previous checkout. Please try again.",
          502,
        );
    }
    // Husk closed or attempt settled meanwhile: trust only fresh state.
    const fresh = await prisma.booking.findUnique({
      where: { id: booking.id },
      select: { status: true },
    });
    if (fresh?.status !== "PENDING") return Response.json({ refresh: true });
  }

  // Reserve the unique attempt before contacting the gateway. Concurrent
  // requests with the same booking snapshot cannot both create a live session.
  const orderId = generateOrderId(booking.code, booking.payments.length + 1);
  const attempt = await prisma
    .$transaction(async (tx) => {
      // Claim the same booking version used to quote this payment before an
      // edit in another tab can replace the selected add-ons.
      const claimed = await tx.booking.updateMany({
        where: {
          id: booking.id,
          updatedAt: booking.updatedAt,
          status: "PENDING",
          detailsCompletedAt: { not: null },
          payments: { none: { status: { in: ["PENDING", "PAID"] } } },
        },
        data: { updatedAt: new Date() },
      });
      if (!claimed.count) return null;
      return tx.payment.create({
        data: {
          bookingId: booking.id,
          provider: "XENDIT",
          orderId,
          amountUsd: chargeUsdCents / 100,
        },
      });
    })
    .catch((e) => {
      if (e.code === "P2002") return null;
      throw e;
    });
  if (!attempt) return error("Booking or payment changed. Please refresh.");

  try {
    const session = await createCardSession(orderId, chargeIdr, booking, pageOrigin);
    if (session.reference_id !== orderId || session.amount !== chargeIdr)
      throw new Error("Payment mismatch");
    const sdkKey = componentsSdkKey(session);
    // Conditional bind: if the row was closed while the create was in
    // flight (stale-husk escape), never hand the key out — kill the session.
    const bound = await prisma.payment.updateMany({
      where: { id: attempt.id, status: "PENDING", sessionId: null },
      data: { sessionId: session.payment_session_id },
    });
    if (bound.count !== 1) {
      await cancelSession(session.payment_session_id).catch(() => {});
      return error(BUSY);
    }
    return Response.json({ sdkKey });
  } catch {
    await prisma.payment.updateMany({
      where: { id: attempt.id, status: "PENDING", sessionId: null },
      data: { status: "FAILED" },
    });
    return error("Card checkout could not be opened. Please try again.", 502);
  }
}

/**
 * Card resume: re-hand the live session's SDK key, settle a finished one, or
 * close a stale session-less husk / stale-rate session (null → caller creates
 * a fresh attempt at the current quote). The SDK key is re-fetched from the
 * session (never stored), so a returning guest resumes the same checkout.
 */
async function resumeXendit(
  pending: LedgerRow,
  quoteIdr: number,
  pageOrigin: string,
): Promise<Response | null> {
  if (!pending.sessionId) {
    const released = await releaseAttempt(pending);
    if (released === "busy") return error(BUSY);
    if (released === "failed")
      return error("Could not retrieve your payment. Please try again.", 502);
    if (released === "settled") return Response.json({ refresh: true });
    return null;
  }
  try {
    const session = await getSession(pending.sessionId);
    if (
      session.payment_session_id !== pending.sessionId ||
      session.reference_id !== pending.orderId
    )
      return error("Payment details could not be verified.");
    if (session.status === "ACTIVE") {
      const origins = session.components_configuration?.origins ?? [];
      const resumable =
        !!session.components_sdk_key && origins.includes(pageOrigin);
      if (resumable && session.amount === quoteIdr)
        return Response.json({ sdkKey: componentsSdkKey(session) });
      if (!resumable) {
        // Legacy hosted-link session (no SDK key), or a session bound to a
        // different browsing origin than the current page: it cannot be
        // resumed inline here. Provably close it (confirmed cancel via
        // releaseAttempt) and fall through to recreate a COMPONENTS session
        // bound to this page origin at the current quote.
        const released = await releaseAttempt(pending);
        if (released === "busy") return error(BUSY);
        if (released === "failed")
          return error(
            "Could not refresh your payment link. Please try again.",
            502,
          );
        if (released === "settled") return Response.json({ refresh: true });
        return null;
      }
      // Stale rate: the page now quotes a different IDR than this live
      // session would charge. Never send the guest to pay a figure the page
      // no longer shows — kill the old session first (confirmed cancel, same
      // fail-closed discipline as a release), then fall through so the
      // caller recreates the attempt at the current quote. A settle that
      // raced in (webhook/other tab) wins: supersede is conditional and the
      // caller re-checks the booking before creating anything.
      const canceled = await cancelSession(pending.sessionId);
      if (canceled.status !== "CANCELED")
        return error(
          "Could not refresh your payment link. Please try again.",
          502,
        );
      await supersedeStaleRate(pending.id);
      return null;
    }
    if ((await settleSession(session)) !== "ok")
      return error("Payment status is being verified.");
    return Response.json({ refresh: true });
  } catch {
    return error("Could not retrieve your payment. Please try again.", 502);
  }
}
