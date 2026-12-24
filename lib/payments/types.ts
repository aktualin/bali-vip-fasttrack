import type { FxRate } from "@/lib/fx";
import type { PaymentProvider, PaymentStatus } from "@/lib/generated/prisma/enums";

/**
 * Payment provider abstraction.
 *
 * Each gateway (Midtrans, PayPal, ...) implements `PaymentAdapter` and lives
 * in its own module under lib/payments/. Application code only ever talks to
 * this interface via `getPaymentAdapter()` (see ./index.ts) — no gateway
 * specifics leak into routes or components.
 */

export interface PaymentCustomer {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface PaymentInput {
  /** Our unique order id sent to the gateway (e.g. "BVF-XXXX-1"). */
  orderId: string;
  /** Booking total in USD (the canonical stored currency). */
  totalUsd: number;
  /** Human label for the line item shown on the payment sheet. */
  productName: string;
  /** e.g. "2 Adult, 1 Child — 25 Dec 2026". */
  breakdownLabel?: string;
  customer: PaymentCustomer;
}

export interface CreatedPayment {
  /** Provider token used by the frontend SDK (Midtrans Snap token). */
  token: string;
  /** Hosted payment page, usable as a fallback/redirect. */
  redirectUrl: string;
  /** What the gateway will actually charge (Midtrans: integer IDR). */
  chargeAmount: number;
  chargeCurrency: string;
}

export interface ParsedNotification {
  orderId: string;
  status: PaymentStatus;
  raw: Record<string, unknown>;
}

export interface PaymentAdapter {
  readonly provider: PaymentProvider;
  /** False for stubbed providers (e.g. PayPal) — factory refuses to return them. */
  readonly isActive: boolean;
  /**
   * Display helper: convert a USD total into what this gateway charges.
   * Async because IDR-charging gateways look up the live USD→IDR rate.
   */
  describeCharge(
    totalUsd: number,
  ): Promise<{ amount: number; currency: string; rate?: FxRate }>;

  createPayment(input: PaymentInput): Promise<CreatedPayment>;

  /**
   * Verify a webhook notification really came from the gateway.
   * Implementations that cannot verify offline must return false-safe.
   */
  verifyNotification(body: unknown): boolean;

  /** Map the gateway's notification into our internal status. */
  parseNotification(body: unknown): ParsedNotification;
}
