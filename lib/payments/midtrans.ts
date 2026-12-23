import { createHash } from "node:crypto";

import { Snap } from "midtrans-client";

import type {
  CreatedPayment,
  ParsedNotification,
  PaymentAdapter,
  PaymentInput,
} from "./types";
import type { PaymentStatus } from "@/lib/generated/prisma/enums";

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

/**
 * Midtrans Snap adapter.
 *
 * Prices are stored in USD but Midtrans charges integer IDR, so amounts are
 * converted with USD_TO_IDR_RATE at charge time (see describeCharge).
 *
 * Webhook authenticity is verified offline with Midtrans' signature rule:
 *   sha512(order_id + status_code + gross_amount + SERVER_KEY)
 * (Midtrans' "signature key" is the server key.)
 */
export class MidtransAdapter implements PaymentAdapter {
  readonly provider = "MIDTRANS" as const;
  readonly isActive = true;

  private snapInstance?: Snap;

  private get snap(): Snap {
    this.snapInstance ??= new Snap({
      isProduction: process.env.MIDTRANS_IS_PRODUCTION === "true",
      serverKey: env("MIDTRANS_SERVER_KEY"),
      clientKey: env("MIDTRANS_CLIENT_KEY"),
    });
    return this.snapInstance;
  }

  private get idrRate(): number {
    const rate = Number(process.env.USD_TO_IDR_RATE ?? "16500");
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new Error("USD_TO_IDR_RATE must be a positive number");
    }
    return rate;
  }

  /** USD total → integer IDR that Midtrans will charge. */
  usdToIdr(totalUsd: number): number {
    return Math.round(totalUsd * this.idrRate);
  }

  describeCharge(totalUsd: number): { amount: number; currency: string } {
    return { amount: this.usdToIdr(totalUsd), currency: "IDR" };
  }

  async createPayment(input: PaymentInput): Promise<CreatedPayment> {
    const grossAmount = this.usdToIdr(input.totalUsd);

    const [firstName, ...rest] = (input.customer.name ?? "Guest").trim().split(/\s+/);
    const customerDetails: Record<string, string> = {
      first_name: firstName,
      last_name: rest.join(" ") || firstName,
    };
    if (input.customer.email) customerDetails.email = input.customer.email;
    if (input.customer.phone) {
      customerDetails.phone = input.customer.phone.startsWith("+")
        ? input.customer.phone
        : `+${input.customer.phone.replace(/^\D+/, "")}`;
    }

    const response = await this.snap.createTransaction({
      transaction_details: {
        order_id: input.orderId,
        gross_amount: grossAmount,
      },
      // Single line item so the itemized total always matches gross_amount
      // exactly (no per-item rounding drift).
      item_details: [
        {
          id: input.orderId,
          price: grossAmount,
          quantity: 1,
          name: input.breakdownLabel
            ? `${input.productName} (${input.breakdownLabel})`
            : input.productName,
        },
      ],
      customer_details: customerDetails,
    });

    return {
      token: response.token,
      redirectUrl: response.redirect_url,
      chargeAmount: grossAmount,
      chargeCurrency: "IDR",
    };
  }

  verifyNotification(body: unknown): boolean {
    if (typeof body !== "object" || body === null) return false;
    const n = body as Record<string, unknown>;
    const orderId = typeof n.order_id === "string" ? n.order_id : null;
    const statusCode = typeof n.status_code === "string" ? n.status_code : null;
    const grossAmount =
      typeof n.gross_amount === "string" ? n.gross_amount : null;
    const signatureKey =
      typeof n.signature_key === "string" ? n.signature_key : null;
    if (!orderId || !statusCode || !grossAmount || !signatureKey) return false;

    const expected = createHash("sha512")
      .update(orderId + statusCode + grossAmount + env("MIDTRANS_SERVER_KEY"))
      .digest("hex");
    return expected === signatureKey;
  }

  parseNotification(body: unknown): ParsedNotification {
    const n = (body ?? {}) as Record<string, unknown>;
    const orderId = String(n.order_id ?? "");
    const transactionStatus = String(n.transaction_status ?? "");
    const fraudStatus = String(n.fraud_status ?? "");

    let status: PaymentStatus;
    switch (transactionStatus) {
      case "settlement":
        status = "PAID";
        break;
      case "capture":
        // Card payment captured: accept → paid, challenge → still pending.
        status = fraudStatus === "accept" ? "PAID" : "PENDING";
        break;
      case "pending":
        status = "PENDING";
        break;
      case "deny":
        status = "FAILED";
        break;
      case "cancel":
        status = "FAILED";
        break;
      case "expire":
        status = "EXPIRED";
        break;
      default:
        status = "PENDING";
    }

    return { orderId, status, raw: n };
  }
}
