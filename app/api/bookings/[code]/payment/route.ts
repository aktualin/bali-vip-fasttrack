import { generateOrderId } from "@/lib/booking-code";
import { addonCents, serviceCents, usdCents } from "@/lib/booking-pricing";
import { paymentWindowExpired } from "@/lib/checkout";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";
import {
  approveLink,
  createOrder,
  orderMatches,
  paypalOrigin,
} from "@/lib/payments/paypal";
import {
  collectAndSettle,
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
 * One checkout workflow, two methods (card embedded + PayPal redirect).
 *
 * POST { method: "card", amountIdr } | { method: "paypal", amountUsdCents }
 *   card   → Xendit COMPONENTS-mode session (CARDS, IDR); responds {sdkKey} so
 *            the guest fills Xendit's hosted card fields inline on /payments.
 *   paypal → PayPal Orders v2 (USD); responds {redirectUrl} (approval link).
 *
 * Payment time limit: the guest has 5 minutes from completing the booking form
 * (detailsCompletedAt) to pay. Xendit's session expires_at cannot be < 10 min,
 * so the limit is enforced here: past the deadline the API refuses (410) and
 * cancels the live gateway session so nothing chargeable outlives the window.
 *
 * The database is USD-only: charges derive from the booking total (including
 * add-on snapshots) via the payment's amountUsd. IDR exists only at Xendit
 * charge time (lib/fx) and in the client equality guard — never stored.
 *
 * No-double-pay invariants (lib/payments/settle.ts): at most one PENDING
 * attempt (unique orderId reserved BEFORE any gateway call); the gateway id is
 * bound with a CONDITIONAL update so a row closed mid-create never hands out
 * its key/link; switching method releases the old attempt first; settlement is
 * idempotent and PAID is never downgraded.
 */

const requestSchema = z.discriminatedUnion("method", [
  z.object({
    method: z.literal("card"),
    amountIdr: z.number().int().positive().max(2147483647),
    billingAddress: z
      .object({
        address: z.string().max(200),
        city: z.string().max(80),
        postalCode: z.string().max(20),
        country: z.string().max(60),
      })
      .partial()
      .optional(),
  }),
  z.object({
    method: z.literal("paypal"),
    amountUsdCents: z.number().int().positive().max(99_999_999),
  }),
]);

const BUSY = "Payment is being prepared. Please refresh in a moment.";
const EXPIRED =
  "The payment time limit has expired. This order can no longer be paid.";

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
  if (!parsed.success) return error("Invalid payment request.");
  const provider = parsed.data.method === "card" ? "XENDIT" : "PAYPAL";
  const origin =
    provider === "XENDIT"
      ? checkoutOrigin(booking.testRates)
      : paypalOrigin(booking.testRates);
  if (!origin)
    return error("Online payment is temporarily unavailable.", 503);
  // The embedded SDK requires origins to match the browsing origin, which may
  // differ from APP_URL (a webhook/return host). Derive it from the request.
  const pageOrigin =
    request.headers.get("origin") || new URL(request.url).origin;

  const pending: LedgerRow | undefined = booking.payments.find(
    (p) => p.status === "PENDING",
  );

  // Payment time limit: past the 5-minute window nothing may be charged. Close
  // any live gateway session so no chargeable checkout outlives the window.
  if (paymentWindowExpired(booking.detailsCompletedAt, new Date())) {
    if (pending) await releaseAttempt(pending).catch(() => {});
    return error(EXPIRED, 410);
  }

  // Money is recomputed server-side; a live attempt pins its USD snapshot.
  const recomputedUsdCents =
    serviceCents(booking.product.category, booking, booking) +
    addonCents(booking.addons);
  const chargeUsdCents = pending
    ? usdCents(pending.amountUsd)
    : recomputedUsdCents;
  if (!pending && usdCents(booking.totalUsd) !== recomputedUsdCents)
    return error("The booking total has changed. Refresh before paying.");
  const chargeIdr =
    provider === "XENDIT"
      ? usdToIdr(chargeUsdCents / 100, (await getUsdIdrRate()).rate)
      : null;

  if (provider === "XENDIT") {
    if (
      chargeIdr === null ||
      !Number.isSafeInteger(chargeIdr) ||
      chargeIdr <= 0 ||
      chargeIdr > 2147483647
    )
      return error("Invalid payment amount.");
    if (parsed.data.method === "card" && parsed.data.amountIdr !== chargeIdr)
      return error("The total has changed. Refresh to review the new total.");
  } else if (
    parsed.data.method === "paypal" &&
    parsed.data.amountUsdCents !== chargeUsdCents
  )
    return error("The total has changed. Refresh to review the new total.");

  if (pending) {
    if (pending.provider === provider) {
      const resumed =
        provider === "XENDIT"
          ? await resumeXendit(pending, chargeIdr!, pageOrigin)
          : await resumePaypal(pending);
      if (resumed) return resumed;
      // null: a stale husk / stale-rate / wrong-origin session was closed —
      // fall through to a fresh attempt at the current quote.
    } else {
      const released = await releaseAttempt(pending);
      if (released === "busy") return error(BUSY);
      if (released === "failed")
        return error(
          "Could not close your previous checkout. Please try again.",
          502,
        );
    }
    const fresh = await prisma.booking.findUnique({
      where: { id: booking.id },
      select: { status: true },
    });
    if (fresh?.status !== "PENDING") return Response.json({ refresh: true });
  }

  // Reserve the unique attempt before contacting the gateway.
  const orderId = generateOrderId(booking.code, booking.payments.length + 1);
  const attempt = await prisma
    .$transaction(async (tx) => {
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
          provider,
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
    if (provider === "XENDIT") {
      const session = await createCardSession(
        orderId,
        chargeIdr!,
        booking,
        pageOrigin,
        parsed.data.method === "card" ? parsed.data.billingAddress : undefined,
      );
      if (session.reference_id !== orderId || session.amount !== chargeIdr)
        throw new Error("Payment mismatch");
      const sdkKey = componentsSdkKey(session);
      const bound = await prisma.payment.updateMany({
        where: { id: attempt.id, status: "PENDING", sessionId: null },
        data: { sessionId: session.payment_session_id },
      });
      if (bound.count !== 1) {
        await cancelSession(session.payment_session_id).catch(() => {});
        return error(BUSY);
      }
      return Response.json({ sdkKey });
    }
    const order = await createOrder(orderId, chargeUsdCents, booking);
    if (!orderMatches(order, orderId, chargeUsdCents))
      throw new Error("Payment mismatch");
    const redirectUrl = approveLink(order);
    const bound = await prisma.payment.updateMany({
      where: { id: attempt.id, status: "PENDING", sessionId: null },
      data: { sessionId: order.id },
    });
    if (bound.count !== 1) return error(BUSY);
    return Response.json({ redirectUrl });
  } catch {
    await prisma.payment.updateMany({
      where: { id: attempt.id, status: "PENDING", sessionId: null },
      data: { status: "FAILED" },
    });
    return error(
      provider === "XENDIT"
        ? "Card checkout could not be opened. Please try again."
        : "PayPal checkout could not be opened. Please try again.",
      502,
    );
  }
}

/**
 * Card resume: re-hand the live session's SDK key only when it is bound to the
 * current browsing origin and the quote matches; otherwise close it (legacy
 * hosted-link session, wrong origin, or stale rate) and recreate.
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
      // Stale rate: kill the old session (confirmed cancel) then recreate.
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

/** PayPal resume: shared claim → read → capture-if-approved → settle path. */
async function resumePaypal(pending: LedgerRow): Promise<Response | null> {
  if (!pending.sessionId) {
    const released = await releaseAttempt(pending);
    if (released === "busy") return error(BUSY);
    if (released === "failed")
      return error("Could not retrieve your payment. Please try again.", 502);
    if (released === "settled") return Response.json({ refresh: true });
    return null;
  }
  try {
    const outcome = await collectAndSettle({
      id: pending.id,
      orderId: pending.orderId,
      sessionId: pending.sessionId,
      amountUsdCents: usdCents(pending.amountUsd),
    });
    switch (outcome.kind) {
      case "redirect":
        return Response.json({ redirectUrl: outcome.url });
      case "settled":
      case "waiting":
        return Response.json({ refresh: true });
      case "busy":
        return error("Payment status is being verified.");
      case "mismatch":
        return error("Payment details could not be verified.");
      case "unreachable":
        return outcome.phase === "capture"
          ? error("Payment status is being verified.")
          : error("Could not retrieve your payment. Please try again.", 502);
    }
  } catch {
    return error("Could not retrieve your payment. Please try again.", 502);
  }
}
