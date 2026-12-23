import "server-only";

import { MidtransAdapter } from "./midtrans";
import { PayPalAdapter } from "./paypal";
import type { PaymentAdapter } from "./types";

const adapters: Record<string, PaymentAdapter> = {
  midtrans: new MidtransAdapter(),
  paypal: new PayPalAdapter(),
};

/**
 * Resolve the payment adapter to use. Defaults to the PAYMENT_PROVIDER env
 * var ("midtrans"). Throws for unknown or not-yet-active providers so the
 * checkout fails loudly instead of silently charging nothing.
 */
export function getPaymentAdapter(provider?: string): PaymentAdapter {
  const name = (provider ?? process.env.PAYMENT_PROVIDER ?? "midtrans")
    .trim()
    .toLowerCase();
  const adapter = adapters[name];
  if (!adapter) {
    throw new Error(`Unknown payment provider: "${name}"`);
  }
  if (!adapter.isActive) {
    throw new Error(`Payment provider "${name}" is not active yet`);
  }
  return adapter;
}

export type { PaymentAdapter, PaymentInput, CreatedPayment, ParsedNotification } from "./types";
