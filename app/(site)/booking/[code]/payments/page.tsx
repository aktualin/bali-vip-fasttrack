import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { CheckoutBreadcrumb } from "@/components/site/checkout/breadcrumb";
import { PaymentStep } from "@/components/site/checkout/payment-step";
import { CheckoutSkeleton } from "@/components/site/checkout/skeleton";
import { Stepper } from "@/components/site/checkout/stepper";
import { ServiceSummary } from "@/components/site/checkout/summary";
import { StatusBadge } from "@/components/site/status-badge";
import { getBookingByCode } from "@/lib/bookings";
import {
  bookingPath,
  buildCheckoutSummary,
  checkoutStep,
} from "@/lib/checkout";
import { categories } from "@/lib/categories";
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
 * Checkout step 3 — "Choose Payment Method" at its own URL. Steps 1, 2 and
 * the Result stay at /booking/[code]; that page redirects here while the
 * booking is payable, and this page redirects back for every other state
 * (form incomplete, paid, cancelled).
 */
export default function PaymentsPage(props: Props) {
  return (
    <div className="checkout bg-[#f4f6f8] px-4 pt-4 pb-14">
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
  // Only the payable state renders here — the parent page owns the rest
  // (Booking Form, Result, cancelled notice).
  if (step !== 3) redirect(bookingPath(booking.code));

  const latestPayment = booking.payments[0];
  const { label, path, directory } = categories[booking.product.category];
  const summary = buildCheckoutSummary(booking, step);

  return (
    <div className="mx-auto max-w-[1136px]">
      <CheckoutBreadcrumb
        directory={directory}
        label={label}
        productPath={`${path}/${booking.product.slug}`}
        productName={booking.productName}
        code={booking.code}
        status={booking.status}
      />
      <Stepper current={3} />

      {booking.testRates && (
        <p className="mt-3 text-xs text-amber-900">
          Test rates · Local preview only. No real charges.
        </p>
      )}

      <div className="mt-6 checkout-grid">
        <div className="min-w-0">
          <PaymentStepWrapper booking={booking} />
        </div>
        <ServiceSummary summary={summary} items={booking.addons}>
          {latestPayment && (
            <div className="checkout-card flex items-center justify-between px-4 py-3">
              <span className="text-sm text-slate-600">Payment</span>
              <StatusBadge value={latestPayment.status} kind="payment" />
            </div>
          )}
        </ServiceSummary>
      </div>
    </div>
  );
}

async function PaymentStepWrapper({ booking }: { booking: BookingRow }) {
  const totalUsd = Number(booking.totalUsd);
  // The one live attempt of the unified workflow, whichever gateway opened it.
  // A live attempt pins the charge (its USD snapshot) exactly like the
  // payment API does, so the shown totals always match the server guard.
  // The database is USD-only: the IDR figure is derived here at render time
  // for display/Xendit and re-derived by the API at charge time.
  const pending = booking.payments.find(
    (p) =>
      p.status === "PENDING" &&
      (p.provider === "XENDIT" || p.provider === "PAYPAL"),
  );
  const chargeUsd = Number(pending?.amountUsd ?? booking.totalUsd);
  const chargeIdr = usdToIdr(chargeUsd, (await getUsdIdrRate()).rate);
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
    />
  );
}
