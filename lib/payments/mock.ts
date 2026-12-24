import type {
  CreatedPayment,
  ParsedNotification,
  PaymentAdapter,
  PaymentInput,
} from "./types";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";
import type { PaymentStatus } from "@/lib/generated/prisma/enums";

/**
 * Development-only simulated gateway.
 *
 * The sandbox Midtrans keys in a fresh .env are placeholders, so a local
 * checkout could never reach a real Snap sheet. MOCK closes the loop:
 * createPayment "issues" a token and points the browser at /dev/mock-pay,
 * a page with explicit Simulate success / failure buttons that settle the
 * Payment row exactly like the Midtrans webhook would.
 *
 * Safety: production builds refuse this adapter unless
 * ALLOW_MOCK_PAYMENTS="true" is set explicitly (see ./index.ts), so a
 * mis-set PAYMENT_PROVIDER can never ship a fake gateway to customers.
 */
/** True in dev, or in production builds that explicitly opt in. */
export function mockPaymentsAllowed(): boolean {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_MOCK_PAYMENTS === "true"
  );
}

export class MockAdapter implements PaymentAdapter {
  readonly provider = "MOCK" as const;

  get isActive(): boolean {
    return mockPaymentsAllowed();
  }

  async describeCharge(totalUsd: number) {
    const fx = await getUsdIdrRate();
    return { amount: usdToIdr(totalUsd, fx.rate), currency: "IDR", rate: fx };
  }

  async createPayment(input: PaymentInput): Promise<CreatedPayment> {
    const { amount } = await this.describeCharge(input.totalUsd);
    return {
      token: `MOCK-${input.orderId}`,
      redirectUrl: `/dev/mock-pay/${encodeURIComponent(input.orderId)}`,
      chargeAmount: amount,
      chargeCurrency: "IDR",
    };
  }

  /**
   * Mock notifications are posted by our own /dev/mock-pay page, which is
   * already gated to non-production; accept a simple envelope marker.
   */
  verifyNotification(body: unknown): boolean {
    if (!mockPaymentsAllowed()) return false;
    if (typeof body !== "object" || body === null) return false;
    return (body as Record<string, unknown>).provider === "MOCK";
  }

  parseNotification(body: unknown): ParsedNotification {
    const n = (body ?? {}) as Record<string, unknown>;
    const status = String(n.status ?? "PENDING");
    return {
      orderId: String(n.order_id ?? ""),
      status: (
        ["PENDING", "PAID", "FAILED", "EXPIRED"] as PaymentStatus[]
      ).includes(status as PaymentStatus)
        ? (status as PaymentStatus)
        : "PENDING",
      raw: n,
    };
  }
}
