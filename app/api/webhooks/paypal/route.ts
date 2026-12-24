import { getOrder, relatedOrderId, verifyWebhook } from "@/lib/payments/paypal";
import { settleOrder } from "@/lib/payments/settle";

/**
 * PayPal webhook — signature verified (via PayPal's verify-webhook-signature
 * API) BEFORE anything touches the database; unverifiable or unconfigured
 * (PAYPAL_WEBHOOK_ID unset) events are rejected.
 *
 * Settlement re-reads the authoritative order and funnels through the same
 * idempotent settleOrder as the return route, so duplicate/out-of-order
 * events are safe. PAYMENT.CAPTURE.COMPLETED also covers a capture whose
 * return redirect was lost. Refunds/reversals never downgrade PAID here —
 * they stay visible in the PayPal dashboard and admin booking history.
 */
export async function POST(request: Request) {
  const event = await verifyWebhook(request.headers, await request.text());
  if (!event) return new Response(null, { status: 401 });

  if (
    event.event_type === "PAYMENT.CAPTURE.COMPLETED" ||
    event.event_type === "PAYMENT.CAPTURE.DENIED"
  ) {
    const orderId = relatedOrderId(event);
    if (orderId) {
      try {
        if ((await settleOrder(await getOrder(orderId))) === "mismatch")
          return new Response(null, { status: 409 });
      } catch {
        // 503 makes PayPal redeliver (up to ~6 retries with backoff).
        return new Response(null, { status: 503 });
      }
    }
  }
  return Response.json({ received: true });
}
