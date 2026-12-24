import type {
  CreatedPayment,
  ParsedNotification,
  PaymentAdapter,
} from "./types";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";

/**
 * PayPal adapter — scaffold only, NOT ACTIVE yet.
 *
 * The checkout flow already supports it structurally: set
 * PAYMENT_PROVIDER="paypal" once implemented, and bookings will route here.
 * House rule: every gateway charges in IDR (see lib/fx), PayPal included —
 * IDR is a supported PayPal payment currency.
 *
 * Implementation sketch (Orders v2 API):
 *  - createPayment: POST /v2/checkout/orders { intent: "CAPTURE",
 *    purchase_units: [{ amount: { currency_code: "IDR", value } }] }
 *    → return the approve link as redirectUrl and order id as token.
 *  - verifyNotification: verify the webhook signature via
 *    POST /v1/notifications/verify-webhook-signature.
 *  - parseNotification: CHECKOUT.ORDER.APPROVED / PAYMENT.CAPTURE.COMPLETED
 *    → PAID; denied/expired → FAILED/EXPIRED.
 */
export class PayPalAdapter implements PaymentAdapter {
  readonly provider = "PAYPAL" as const;
  readonly isActive = false;

  async describeCharge(totalUsd: number) {
    const fx = await getUsdIdrRate();
    return { amount: usdToIdr(totalUsd, fx.rate), currency: "IDR", rate: fx };
  }

  createPayment(): Promise<CreatedPayment> {
    throw new Error("PayPal provider is not active yet");
  }

  verifyNotification(): boolean {
    return false;
  }

  parseNotification(body: unknown): ParsedNotification {
    const n = (body ?? {}) as Record<string, unknown>;
    const resource = n.resource as Record<string, unknown> | undefined;
    return {
      orderId: String(n.order_id ?? resource?.id ?? ""),
      status: "PENDING",
      raw: n,
    };
  }
}
