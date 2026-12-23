import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { DetailsForm, type PassengerSlot } from "@/components/site/checkout/details-form";
import { PaymentStep } from "@/components/site/checkout/payment-step";
import { Stepper } from "@/components/site/checkout/stepper";
import { StatusBadge } from "@/components/site/status-badge";
import { getBookingByCode } from "@/lib/bookings";
import {
  formatDateTime,
  formatUsd,
  passengerBreakdown,
} from "@/lib/format";
import { getPaymentAdapter } from "@/lib/payments";

interface Props {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `Booking ${code.toUpperCase()}` };
}

export default function BookingPage(props: Props) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Suspense fallback={<CheckoutSkeleton />}>
        <Checkout params={props.params} />
      </Suspense>
    </div>
  );
}

async function Checkout({ params }: Props) {
  const { code } = await params;
  const booking = await getBookingByCode(code);
  if (!booking) notFound();

  const latestPayment = booking.payments[0];
  const paymentPaid =
    booking.status !== "PENDING" && booking.status !== "CANCELLED";

  // Step resolution: details → payment → confirmation
  let step: 1 | 2 | 3 = 3;
  if (booking.status === "CANCELLED") step = 3;
  else if (!booking.detailsCompletedAt) step = 1;
  else if (!paymentPaid) step = 2;

  const slots: PassengerSlot[] = [];
  let index = 0;
  for (let i = 0; i < booking.adults; i++)
    slots.push({ index: index++, type: "ADULT", label: `Adult ${i + 1}` });
  for (let i = 0; i < booking.children; i++)
    slots.push({ index: index++, type: "CHILD", label: `Child ${i + 1}` });
  for (let i = 0; i < booking.infants; i++)
    slots.push({ index: index++, type: "INFANT", label: `Infant ${i + 1}` });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-zinc-400">
            Booking code
          </p>
          <h1 className="font-mono text-2xl font-bold tracking-tight text-zinc-950">
            {booking.code}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge value={booking.status} />
          <Stepper current={step} />
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          {booking.status === "CANCELLED" ? (
            <CancelledNotice code={booking.code} />
          ) : step === 1 ? (
            <DetailsForm bookingCode={booking.code} slots={slots} />
          ) : step === 2 ? (
            <PaymentStepWrapper booking={booking} />
          ) : (
            <Confirmation booking={booking} />
          )}
        </div>

        <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-5 lg:sticky lg:top-24">
          <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-400">
            Your booking
          </h2>
          <p className="mt-3 font-semibold leading-snug text-zinc-950">
            {booking.productName}
          </p>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">Date & time</dt>
              <dd className="text-right font-medium text-zinc-900">
                {formatDateTime(booking.serviceDate)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">Passengers</dt>
              <dd className="text-right font-medium text-zinc-900">
                {passengerBreakdown(
                  booking.adults,
                  booking.children,
                  booking.infants,
                )}
              </dd>
            </div>
            {booking.flightNumber && (
              <div className="flex justify-between gap-3">
                <dt className="text-zinc-500">Flight</dt>
                <dd className="text-right font-medium text-zinc-900">
                  {booking.airline} {booking.flightNumber}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-3 border-t border-zinc-100 pt-2.5">
              <dt className="font-medium text-zinc-500">Total</dt>
              <dd className="text-lg font-bold text-zinc-950">
                {formatUsd(Number(booking.totalUsd))}
              </dd>
            </div>
          </dl>
          {latestPayment && step >= 2 && (
            <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
              <span className="text-xs text-zinc-400">Payment</span>
              <StatusBadge value={latestPayment.status} kind="payment" />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function PaymentStepWrapper({
  booking,
}: {
  booking: Awaited<ReturnType<typeof getBookingByCode>> & object;
}) {
  const totalUsd = Number(booking.totalUsd);
  const adapter = getPaymentAdapter();
  const { amount } = adapter.describeCharge(totalUsd);

  return (
    <PaymentStep
      bookingCode={booking.code}
      totalUsd={totalUsd}
      chargeAmountIdr={amount}
      midtransClientKey={process.env.MIDTRANS_CLIENT_KEY ?? ""}
      midtransIsProduction={process.env.MIDTRANS_IS_PRODUCTION === "true"}
      hasPendingPayment={booking.payments.some(
        (payment) => payment.status === "PENDING",
      )}
    />
  );
}

function Confirmation({
  booking,
}: {
  booking: NonNullable<Awaited<ReturnType<typeof getBookingByCode>>>;
}) {
  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-2xl text-white">
        ✓
      </div>
      <h2 className="mt-4 text-xl font-bold text-zinc-950">
        Payment received — thank you!
      </h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600">
        Your booking <span className="font-mono font-semibold">{booking.code}</span>{" "}
        is now waiting for our operations team to confirm. This usually takes
        less than 2 hours (24/7). Once confirmed, your voucher becomes
        available on the booking status page.
      </p>

      {booking.voucherCode ? (
        <Link
          href={`/voucher/${booking.voucherCode}`}
          className="mt-5 inline-block rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          View your voucher →
        </Link>
      ) : (
        <Link
          href={`/cek-booking?code=${booking.code}`}
          className="mt-5 inline-block rounded-xl bg-zinc-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800"
        >
          Track booking status →
        </Link>
      )}

      <p className="mt-4 text-xs text-zinc-400">
        Keep your booking code safe — you can check the status any time via My
        Booking.
      </p>
    </div>
  );
}

function CancelledNotice({ code }: { code: string }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50/60 p-6">
      <h2 className="text-xl font-bold text-zinc-950">Booking cancelled</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600">
        Booking <span className="font-mono font-semibold">{code}</span> has been
        cancelled. If you already paid, our team will contact you about the
        refund. Need help? Reach us via WhatsApp (chat button).
      </p>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-8 w-48 rounded bg-zinc-100" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="h-96 rounded-2xl bg-zinc-100" />
        <div className="h-64 rounded-2xl bg-zinc-100" />
      </div>
    </div>
  );
}
