import "server-only";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  approveLink,
  captureOrder,
  getOrder,
  orderMatches,
  type Order,
} from "./paypal";
import { cancelSession, getSession, type Session } from "./xendit";

/**
 * One settlement & collection ledger for every provider — the durable state
 * machine behind the single checkout workflow.
 *
 * Idempotence: every transition is a conditional single-statement updateMany,
 * so duplicate webhooks, out-of-order events, retries, and cross-provider
 * races settle each payment at most once and move the booking
 * PENDING → PAYMENT_PAID at most once. PAID is never downgraded; a stray
 * second-provider payment that lands after settle still records PAID on its
 * own row (visible for a manual refund) without touching the booking.
 *
 * Durable guards against double payment while switching method:
 *  - PENDING with sessionId = null means a gateway create may still be IN
 *    FLIGHT. Releases wait (bounded) for it to reach a durable state and
 *    fail closed ("busy") otherwise; after STALE_MS the row is a crashed
 *    husk and may be closed — late money still self-heals through
 *    settleSession's orphan backfill / settleOrder, which record it.
 *  - PayPal captures hold a claim in rawNotification ({"capture": ...}).
 *    claimCapture and supersedeUnclaimed are single-statement updates that
 *    share the predicate {status: PENDING, rawNotification: NULL}, so
 *    exactly one of capture-vs-switch wins the row. A capture timeout keeps
 *    the claim (ambiguous outcome — the deterministic PayPal-Request-Id plus
 *    the webhook converge the ledger); a non-terminal capture (e.g. eCheck)
 *    upgrades to PENDING_SETTLEMENT, which blocks switching until the
 *    webhook settles it. Stale IN_FLIGHT claims (crashed process) are
 *    reclaimable/closeable after STALE_MS.
 */

// Gateway calls time out at ~15 s (AbortSignal in the provider modules). A
// PENDING row that has not moved for longer than this is a crashed husk.
const STALE_MS = 120_000;

// Bounded wait for a concurrent in-flight gateway call to reach the ledger.
const WAIT_MS = 10_000;
const WAIT_INTERVAL_MS = 750;

export interface LedgerRow {
  id: string;
  provider: "XENDIT" | "MIDTRANS" | "PAYPAL" | "MOCK";
  orderId: string;
  sessionId: string | null;
  amountUsd: Prisma.Decimal;
  rawNotification: Prisma.JsonValue;
  updatedAt: Date;
}

type Claim = "IN_FLIGHT" | "PENDING_SETTLEMENT";

const IN_FLIGHT = { capture: "IN_FLIGHT" as const };
const PENDING_SETTLEMENT = { capture: "PENDING_SETTLEMENT" as const };

function staleCutoff() {
  return new Date(Date.now() - STALE_MS);
}

function isStale(row: { updatedAt: Date }) {
  return row.updatedAt < staleCutoff();
}

function claimOf(row: { rawNotification: Prisma.JsonValue }): Claim | null {
  const value = row.rawNotification as { capture?: unknown } | null;
  return value?.capture === "IN_FLIGHT" || value?.capture === "PENDING_SETTLEMENT"
    ? value.capture
    : null;
}

// ---------------------------------------------------------------------------
// Capture claims (PayPal) — the mutex between "capture in flight" and
// "guest switched method". Both sides are single conditional statements on
// the same row predicate; the database serializes them.
// ---------------------------------------------------------------------------

async function claimCapture(paymentId: string) {
  const fresh = await prisma.payment.updateMany({
    where: {
      id: paymentId,
      status: "PENDING",
      rawNotification: { equals: Prisma.DbNull },
    },
    data: { rawNotification: IN_FLIGHT },
  });
  if (fresh.count === 1) return true;
  // A crashed capturer leaves a stale IN_FLIGHT claim; reclaim it so the
  // guest is not locked out forever. PENDING_SETTLEMENT is never reclaimed
  // here — real money is moving and only its webhook settle may clear it.
  const stale = await prisma.payment.updateMany({
    where: {
      id: paymentId,
      status: "PENDING",
      updatedAt: { lt: staleCutoff() },
      rawNotification: { path: ["capture"], equals: "IN_FLIGHT" },
    },
    data: { rawNotification: IN_FLIGHT },
  });
  return stale.count === 1;
}

async function releaseCapture(paymentId: string) {
  await prisma.payment.updateMany({
    where: {
      id: paymentId,
      status: "PENDING",
      rawNotification: { path: ["capture"], equals: "IN_FLIGHT" },
    },
    data: { rawNotification: Prisma.DbNull },
  });
}

async function awaitCaptureSettlement(paymentId: string) {
  await prisma.payment.updateMany({
    where: { id: paymentId, status: "PENDING" },
    data: { rawNotification: PENDING_SETTLEMENT },
  });
}

// ---------------------------------------------------------------------------
// Bounded waits — releases must not fail open while a sibling request's
// gateway call is still in flight.
// ---------------------------------------------------------------------------

interface PollRow {
  status: "PENDING" | "PAID" | "FAILED" | "EXPIRED";
  sessionId: string | null;
  rawNotification: Prisma.JsonValue;
  updatedAt: Date;
}

async function pollRow(
  paymentId: string,
  done: (row: PollRow) => boolean,
): Promise<PollRow | null> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const row = await prisma.payment.findUnique({
      where: { id: paymentId },
      select: {
        status: true,
        sessionId: true,
        rawNotification: true,
        updatedAt: true,
      },
    });
    if (!row) return null;
    if (done(row)) return row;
    if (Date.now() >= deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, WAIT_INTERVAL_MS));
  }
}

function waitForCreate(paymentId: string) {
  return pollRow(
    paymentId,
    (row) => row.status !== "PENDING" || row.sessionId !== null,
  );
}

function waitForCapture(paymentId: string) {
  return pollRow(
    paymentId,
    (row) => row.status !== "PENDING" || claimOf(row) === null,
  );
}

// ---------------------------------------------------------------------------
// Closing attempts (supersede) — conditional, never downgrades PAID.
// ---------------------------------------------------------------------------

/** Close a PENDING row. Used where no claim can exist (Xendit after a
 *  confirmed cancel, stale husks, dead legacy gateways). */
async function supersedePayment(paymentId: string, reason: string) {
  await prisma.payment.updateMany({
    where: { id: paymentId, status: "PENDING" },
    data: { status: "FAILED", rawNotification: { superseded: reason } },
  });
}

/**
 * Close a live Xendit attempt whose session would charge a stale rate — the
 * checkout page now quotes a different IDR and the guest must never pay a
 * figure the page no longer shows. The caller cancels the session (confirmed
 * CANCELED) BEFORE calling, so no chargeable link outlives its ledger row.
 * Conditional on PENDING: a concurrent settle still wins and records PAID.
 */
export async function supersedeStaleRate(paymentId: string) {
  await prisma.payment.updateMany({
    where: { id: paymentId, status: "PENDING" },
    data: { status: "FAILED", rawNotification: { superseded: "stale-rate" } },
  });
}

/** Close only when unclaimed — the PayPal-side half of the capture mutex. */
async function supersedeUnclaimed(paymentId: string, reason: string) {
  const closed = await prisma.payment.updateMany({
    where: {
      id: paymentId,
      status: "PENDING",
      rawNotification: { equals: Prisma.DbNull },
    },
    data: { status: "FAILED", rawNotification: { superseded: reason } },
  });
  return closed.count === 1;
}

/** Close a crashed husk (create or capture that will never finish). */
async function supersedeStale(paymentId: string, reason: string) {
  const closed = await prisma.payment.updateMany({
    where: { id: paymentId, status: "PENDING", updatedAt: { lt: staleCutoff() } },
    data: { status: "FAILED", rawNotification: { superseded: reason, stale: true } },
  });
  return closed.count === 1;
}

// ---------------------------------------------------------------------------
// Settlement
// ---------------------------------------------------------------------------

// Xendit: accept only authenticated session events or a direct
// server-to-server read. Verification is identity-based — unique orderId
// (reference_id) plus the sessionId bound at creation after the create echo
// (amount included) was checked — because the database is USD-only and the
// charged IDR is runtime-derived. Currency/shape are enforced by the zod
// schema on the event itself (IDR literal, positive integer amount).
export async function settleSession(session: Session) {
  const payment = await prisma.payment.findUnique({
    where: { orderId: session.reference_id },
    select: {
      id: true,
      bookingId: true,
      provider: true,
      sessionId: true,
    },
  });
  if (!payment || payment.provider !== "XENDIT") return "unknown";

  let sessionId = payment.sessionId;
  if (!sessionId) {
    // Orphan rescue: a crash between the gateway create and our sessionId
    // write leaves a session-less row while money can still move on that
    // session. A genuine event identifies it — backfill atomically, then
    // settle normally (late payments record PAID for refund visibility).
    const backfilled = await prisma.payment.updateMany({
      where: { id: payment.id, sessionId: null },
      data: { sessionId: session.payment_session_id },
    });
    if (backfilled.count === 1) {
      sessionId = session.payment_session_id;
    } else {
      const reread = await prisma.payment.findUnique({
        where: { id: payment.id },
        select: { sessionId: true },
      });
      sessionId = reread?.sessionId ?? null;
      if (!sessionId) return "retry";
    }
  }

  if (
    sessionId !== session.payment_session_id ||
    session.status === "ACTIVE" ||
    (session.status === "COMPLETED" && !session.payment_id)
  )
    return "mismatch";

  const paid = session.status === "COMPLETED";
  await prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, status: paid ? { not: "PAID" } : "PENDING" },
      data: {
        status: paid
          ? "PAID"
          : session.status === "EXPIRED"
            ? "EXPIRED"
            : "FAILED",
        paidAt: paid ? new Date() : null,
        rawNotification: {
          status: session.status,
          payment_id: session.payment_id ?? null,
        },
      },
    });
    if (paid && updated.count === 1) {
      await tx.booking.updateMany({
        where: { id: payment.bookingId, status: "PENDING" },
        data: { status: "PAYMENT_PAID" },
      });
    }
  });
  return "ok";
}

// PayPal: settle from the authoritative order object — capture response,
// checkout resume read, return-route read, or webhook re-fetch all funnel
// through here. PayPal charges USD (the booking's canonical currency), so
// the recorded amount is the payment's USD snapshot, compared in cents.
export async function settleOrder(order: Order) {
  const payment = await prisma.payment.findUnique({
    where: { sessionId: order.id },
    select: {
      id: true,
      bookingId: true,
      provider: true,
      orderId: true,
      amountUsd: true,
    },
  });
  if (!payment || payment.provider !== "PAYPAL") return "unknown";
  if (
    !orderMatches(
      order,
      payment.orderId,
      Math.round(Number(payment.amountUsd) * 100),
    )
  )
    return "mismatch";

  const capture = order.purchase_units[0]?.payments?.captures?.[0];
  const paid = order.status === "COMPLETED" && capture?.status === "COMPLETED";
  const expired = order.status === "EXPIRED";
  const failed =
    !paid &&
    !expired &&
    (capture?.status === "DENIED" || order.status === "VOIDED");
  // CREATED / APPROVED / capture still PENDING: nothing final yet — stay
  // PENDING and let the next event (or webhook) settle.
  if (!paid && !expired && !failed) return "ok";

  await prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, status: paid ? { not: "PAID" } : "PENDING" },
      data: {
        status: paid ? "PAID" : expired ? "EXPIRED" : "FAILED",
        paidAt: paid ? new Date() : null,
        rawNotification: {
          order_status: order.status,
          capture_id: capture?.id ?? null,
          capture_status: capture?.status ?? null,
        },
      },
    });
    if (paid && updated.count === 1) {
      await tx.booking.updateMany({
        where: { id: payment.bookingId, status: "PENDING" },
        data: { status: "PAYMENT_PAID" },
      });
    }
  });
  return "ok";
}

// ---------------------------------------------------------------------------
// Collect (PayPal) — one code path for the checkout resume and the return
// route: claim the row, read the authoritative order, capture only what the
// guest already approved, settle.
// ---------------------------------------------------------------------------

export type CollectOutcome =
  | { kind: "redirect"; url: string }
  /** Ledger reached a final state (PAID / FAILED / EXPIRED). */
  | { kind: "settled" }
  /** Capture initiated but not terminal — the webhook will finalize. */
  | { kind: "waiting" }
  /** Another collect/settle owns the row right now — fail closed. */
  | { kind: "busy" }
  /** The order is not this attempt's recorded charge — never settle it. */
  | { kind: "mismatch" }
  /** phase "pre": nothing was sent, safe to retry. phase "capture": the
   *  capture may have landed — the claim stays held on purpose. */
  | { kind: "unreachable"; phase: "pre" | "capture" };

export async function collectAndSettle(payment: {
  id: string;
  orderId: string;
  sessionId: string;
  amountUsdCents: number;
}): Promise<CollectOutcome> {
  if (!(await claimCapture(payment.id))) {
    const row = await prisma.payment.findUnique({
      where: { id: payment.id },
      select: { status: true },
    });
    // Left PENDING ⇒ someone else holds the claim; otherwise it settled.
    return row?.status === "PENDING" ? { kind: "busy" } : { kind: "settled" };
  }

  let order: Order;
  try {
    order = await getOrder(payment.sessionId);
  } catch {
    await releaseCapture(payment.id);
    return { kind: "unreachable", phase: "pre" };
  }
  if (!orderMatches(order, payment.orderId, payment.amountUsdCents)) {
    await releaseCapture(payment.id);
    return { kind: "mismatch" };
  }

  if (order.status === "APPROVED") {
    try {
      order = await captureOrder(order, payment.orderId);
    } catch {
      // Ambiguous: the capture may have landed despite the dropped
      // connection. Keep the claim so no switch can open a second chargeable
      // checkout; the deterministic PayPal-Request-Id makes any later retry
      // charge-free, and the webhook (or the STALE_MS escape) converges.
      return { kind: "unreachable", phase: "capture" };
    }
  }

  const capture = order.purchase_units[0]?.payments?.captures?.[0];
  if (capture?.status === "PENDING") {
    // Non-terminal capture (e.g. eCheck): real money is moving — block
    // method switching until the capture webhook settles this row.
    await awaitCaptureSettlement(payment.id);
    return { kind: "waiting" };
  }
  if (
    !capture &&
    (order.status === "CREATED" ||
      order.status === "APPROVED" ||
      order.status === "PAYER_ACTION_REQUIRED")
  ) {
    await releaseCapture(payment.id);
    return { kind: "redirect", url: approveLink(order) };
  }
  const result = await settleOrder(order);
  return result === "ok" ? { kind: "settled" } : { kind: "mismatch" };
}

// ---------------------------------------------------------------------------
// Release (method switch) — close the live attempt of ANY provider so at
// most one chargeable checkout exists per booking. Fail closed: when the
// old attempt cannot be provably closed, the switch is refused.
// ---------------------------------------------------------------------------

export type ReleaseOutcome = "released" | "settled" | "busy" | "failed";

export async function releaseAttempt(
  pending: LedgerRow,
): Promise<ReleaseOutcome> {
  if (pending.provider === "XENDIT") return releaseXendit(pending);
  if (pending.provider === "PAYPAL") return releasePaypal(pending);
  // Dead legacy gateways (MIDTRANS/MOCK): no money can move any more.
  await supersedePayment(pending.id, "switched-method");
  return "released";
}

/**
 * The hosted Xendit link charges independently of our database, so it must
 * be provably dead (cancelled/expired) — or settled — before a second
 * chargeable checkout may open.
 */
async function releaseXendit(pending: LedgerRow): Promise<ReleaseOutcome> {
  let sessionId = pending.sessionId;
  if (!sessionId) {
    // A create call may still be in flight; wait for it to reach the ledger.
    if (!isStale(pending)) {
      const row = await waitForCreate(pending.id);
      if (!row) return "busy";
      if (row.status !== "PENDING") return "settled";
      sessionId = row.sessionId;
    }
    if (!sessionId) {
      // Crashed husk: close it. A session that was still created gateway-
      // side self-heals through settleSession's orphan backfill.
      return (await supersedeStale(pending.id, "switched-method"))
        ? "released"
        : "busy";
    }
  }
  try {
    const session = await getSession(sessionId);
    if (session.status === "COMPLETED") {
      // Paid in another tab meanwhile: settle instead of switching.
      return (await settleSession(session)) === "ok" ? "settled" : "failed";
    }
    if (session.status === "ACTIVE") {
      const canceled = await cancelSession(sessionId);
      if (canceled.status !== "CANCELED") return "failed";
    }
    // EXPIRED / CANCELED sessions are already inert. A concurrent webhook
    // settle flipping this row to PAID is fine: supersede is conditional and
    // the caller re-checks the booking before opening a new checkout.
    await supersedePayment(pending.id, "switched-method");
    return "released";
  } catch {
    return "failed";
  }
}

/**
 * A PayPal order only charges through our capture, which requires an
 * unclaimed PENDING row — so ledger-side closing is sufficient, provided the
 * claim mutex and the authoritative order read are honored.
 */
async function releasePaypal(pending: LedgerRow): Promise<ReleaseOutcome> {
  let current = pending;

  const claim = claimOf(current);
  if (claim === "PENDING_SETTLEMENT") return "busy";
  if (claim === "IN_FLIGHT" && !isStale(current)) {
    const row = await waitForCapture(current.id);
    if (!row) return "busy";
    if (row.status !== "PENDING") return "settled";
    const settledClaim = claimOf(row);
    if (settledClaim === "PENDING_SETTLEMENT") return "busy";
    if (settledClaim === "IN_FLIGHT" && !isStale(row)) return "busy";
    current = { ...current, updatedAt: row.updatedAt };
  }

  if (!current.sessionId) {
    if (!isStale(current)) {
      const row = await waitForCreate(current.id);
      if (!row) return "busy";
      if (row.status !== "PENDING") return "settled";
      current = {
        ...current,
        sessionId: row.sessionId,
        updatedAt: row.updatedAt,
      };
    }
    if (!current.sessionId)
      return (await supersedeStale(current.id, "switched-method"))
        ? "released"
        : "busy";
  }

  // Authoritative read: an order that completed (or whose capture is still
  // settling) must never be superseded blindly. The non-terminal-capture
  // check MUST come first — a COMPLETED order can still carry a PENDING
  // capture (eCheck), and money in flight blocks the switch.
  try {
    const order = await getOrder(current.sessionId);
    if (
      orderMatches(
        order,
        current.orderId,
        Math.round(Number(current.amountUsd) * 100),
      )
    ) {
      if (order.purchase_units[0]?.payments?.captures?.[0]?.status === "PENDING") {
        await awaitCaptureSettlement(current.id);
        return "busy";
      }
      if (order.status === "COMPLETED")
        return (await settleOrder(order)) === "ok" ? "settled" : "failed";
    }
  } catch {
    // PayPal unreachable: ledger-side closing is still safe — a capture
    // requires this same PENDING-and-unclaimed row, and the shared predicate
    // means only one of us can take it.
  }

  if (await supersedeUnclaimed(current.id, "switched-method")) return "released";

  // Lost the row race: either a capture claimed it just now, or it settled.
  const row = await prisma.payment.findUnique({
    where: { id: current.id },
    select: { status: true, rawNotification: true, updatedAt: true },
  });
  if (!row || row.status !== "PENDING") return "settled";
  if (claimOf(row) === "IN_FLIGHT" && isStale(row))
    return (await supersedeStale(current.id, "switched-method"))
      ? "released"
      : "busy";
  return "busy";
}
