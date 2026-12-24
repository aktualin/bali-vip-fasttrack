import {
  eventEnvelope,
  isSessionEvent,
  notification,
  validCallback,
} from "@/lib/payments/xendit";
import { settleSession } from "@/lib/payments/settle";

export async function POST(request: Request) {
  if (!validCallback(request.headers.get("x-callback-token"))) {
    return new Response(null, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const envelope = eventEnvelope.safeParse(body);
  if (!envelope.success) {
    // Authenticated but not an Xendit event envelope at all — genuine 400.
    console.error("[xendit-webhook] malformed body", envelope.error.issues);
    return new Response(null, { status: 400 });
  }
  if (!isSessionEvent(envelope.data.event)) {
    // Xendit delivers every subscribed event to this one URL
    // (payment_token.*, payment.*, …). Ack them so Xendit stops retrying;
    // the ledger only settles from payment_session.* events.
    return Response.json({ received: true, ignored: envelope.data.event });
  }
  const parsed = notification.safeParse(body);
  if (!parsed.success) {
    console.error(
      "[xendit-webhook] unexpected payment_session payload",
      envelope.data.event,
      parsed.error.issues,
    );
    return new Response(null, { status: 400 });
  }
  const result = await settleSession(parsed.data.data);
  if (result === "retry") return new Response(null, { status: 503 });
  if (result === "mismatch") return new Response(null, { status: 409 });
  return Response.json({ received: true });
}
