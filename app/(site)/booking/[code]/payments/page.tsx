import { arrivalPaymentError } from "@/lib/arrival-services";
import { backToDetails } from "../actions";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { PaymentStep } from "@/components/site/checkout/payment-step";
import { PaymentSummary } from "@/components/site/checkout/payment-summary";
import { CheckoutSkeleton } from "@/components/site/checkout/skeleton";
import { getBookingByCode } from "@/lib/bookings";
import {
  bookingPath,
  buildCheckoutSummary,
  checkoutStep,
  paymentDeadlineAt,
} from "@/lib/checkout";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";
import { paypalOrigin } from "@/lib/payments/paypal";
import { checkoutOrigin } from "@/lib/payments/xendit";

interface Props {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `Payment ${code.toUpperCase()}` };
}

/**
 * Checkout step 3 — "Payment" at its own URL (tondest-style: countdown-bound
 * Credit Card / PayPal accordion + order summary). Steps 1–2 and the Result
 * stay at /booking/[code]; that page redirects here while payable, and this
 * page redirects back for every other state.
 */
export default function PaymentsPage(props: Props) {
  return (
    <div className="bg-muted/40 px-4 pt-6 pb-14">
      <Suspense fallback={<CheckoutSkeleton />}>
        <Payments params={props.params} />
      </Suspense>
    </div>
  );
}

type BookingRow = NonNullable<Awaited<ReturnType<typeof getBookingByCode>>>;

async function Payments({ params }: Props) {
  const { code } = await params;
  const booking = await getBookingByCode(code);
  if (!booking) notFound();

  const hasAddons =
    booking.product.addons.length > 0 || booking.addons.length > 0;
  const step = checkoutStep({
    status: booking.status,
    addonsCompletedAt: booking.addonsCompletedAt,
    detailsCompletedAt: booking.detailsCompletedAt,
    hasAddons,
  });
  if (step !== 3) redirect(bookingPath(booking.code));

  const summary = buildCheckoutSummary(booking, step);

  return (
    <div className="mx-auto max-w-[1136px]">
      {booking.testRates && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
          Test rates · Local preview only. No real charges.
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <PaymentStepWrapper booking={booking} />
        </div>
        <PaymentSummary booking={booking} summary={summary} />
      </div>
    </div>
  );
}

async function PaymentStepWrapper({ booking }: { booking: BookingRow }) {
  const totalUsd = Number(booking.totalUsd);
  // The one live attempt, whichever gateway opened it; it pins the charge.
  const pending = booking.payments.find(
    (p) =>
      p.status === "PENDING" &&
      (p.provider === "XENDIT" || p.provider === "PAYPAL"),
  );
  const reason = !pending && arrivalPaymentError(booking);
  if (reason)
    return (
      <div className="space-y-4 rounded-xl border bg-card p-5">
        <p role="alert">{reason}</p>
        <form action={backToDetails.bind(null, booking.code)}>
          <Button type="submit">Review booking details</Button>
        </form>
      </div>
    );
  const chargeUsd = Number(pending?.amountUsd ?? booking.totalUsd);
  const chargeIdr = usdToIdr(chargeUsd, (await getUsdIdrRate()).rate);
  const deadline = paymentDeadlineAt(booking.detailsCompletedAt);
  return (
    <PaymentStep
      bookingCode={booking.code}
      totalUsd={totalUsd}
      chargeAmountIdr={chargeIdr}
      chargeAmountUsd={chargeUsd}
      cardConfigured={!!checkoutOrigin(booking.testRates)}
      paypalConfigured={!!paypalOrigin(booking.testRates)}
      pendingProvider={
        pending ? (pending.provider === "PAYPAL" ? "PAYPAL" : "XENDIT") : null
      }
      deadlineAt={deadline ? deadline.toISOString() : null}
    />
  );
}
