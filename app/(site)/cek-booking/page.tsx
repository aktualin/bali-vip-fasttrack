import { AddonBreakdown } from "@/components/site/checkout/addon-breakdown";
import { passengerCount } from "@/lib/booking-pricing";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { LookupForm } from "@/components/site/lookup-form";
import { StatusBadge } from "@/components/site/status-badge";
import { getBookingByCode } from "@/lib/bookings";
import {
  formatDateTime,
  formatUsd,
  passengerBreakdown,
} from "@/lib/format";

export const metadata: Metadata = {
  title: "My Booking",
  description:
    "Enter your booking code to see your order and payment status, and access your voucher.",
};

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function CekBookingPage(props: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <nav className="text-xs text-slate-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-blue-600">
          Home
        </Link>
        <span className="px-1">/</span>
        <span className="text-zinc-600">My Booking</span>
      </nav>

      <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-900">
        Check your booking
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        Enter the booking code from your confirmation to see your order &amp;
        payment status.
      </p>

      <Suspense fallback={<div className="mt-8 h-40 animate-pulse rounded-2xl bg-zinc-100" />}>
        <Lookup searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Lookup({ searchParams }: Props) {
  const params = await searchParams;
  const code = typeof params.code === "string" ? params.code.trim() : "";
  const booking = code ? await getBookingByCode(code) : null;
  const notFound = code !== "" && booking === null;

  return (
    <div className="mt-8 space-y-8">
      <LookupForm initialCode={code} />

      {notFound && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          No booking found for code <span className="font-mono font-semibold">{code}</span>.
          Check the code shown at checkout.
        </p>
      )}

      {booking && (
        <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 bg-zinc-50 px-5 py-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-slate-500">
                Booking code
              </p>
              <p className="font-mono text-lg font-bold text-navy-900">
                {booking.code}
              </p>
            </div>
            <StatusBadge value={booking.status} />
          </header>

          <div className="grid gap-x-8 gap-y-4 px-5 py-5 text-sm sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Service
              </p>
              <p className="mt-0.5 font-semibold text-navy-900">
                {booking.productName}
              </p>
              <p className="text-zinc-500">{booking.product.locationLabel}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Date & time
              </p>
              <p className="mt-0.5 font-medium text-zinc-900">
                {formatDateTime(booking.serviceDate)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Passengers
              </p>
              <p className="mt-0.5 font-medium text-zinc-900">
                {passengerBreakdown(
                  booking.adults,
                  booking.children,
                  booking.infants,
                )}
              </p>
            </div>
            {booking.flightNumber && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Flight
                </p>
                <p className="mt-0.5 font-medium text-zinc-900">
                  {booking.airline} {booking.flightNumber}
                </p>
              </div>
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total
              </p>
              <p className="mt-0.5 text-base font-bold text-navy-900">
                {formatUsd(Number(booking.totalUsd))}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Payment
              </p>
              <div className="mt-1">
                {booking.payments[0] ? (
                  <StatusBadge value={booking.payments[0].status} kind="payment" />
                ) : (
                  <span className="text-zinc-500">No payment yet</span>
                )}
              </div>
            </div>
          </div>

          {booking.addons.length > 0 && (
            <div className="border-t border-zinc-100 px-5 py-4 text-sm">
              <h3 className="mb-2 font-semibold">Additional Details</h3>
              <AddonBreakdown items={booking.addons} passengers={passengerCount(booking)} />
            </div>
          )}
          {booking.passengers.length > 0 && (
            <div className="border-t border-zinc-100 px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Passenger names
              </p>
              <ul className="mt-2 space-y-1 text-sm text-zinc-700">
                {booking.passengers.map((pax) => (
                  <li key={pax.id}>
                    {pax.fullName}{" "}
                    <span className="text-xs text-slate-500">({pax.type.toLowerCase()})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 bg-zinc-50 px-5 py-4">
            {booking.voucherCode ? (
              <Link
                href={`/voucher/${booking.voucherCode}`}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                View voucher →
              </Link>
            ) : (
              <p className="text-xs text-zinc-500">
                Your voucher appears here once our team confirms the booking.
              </p>
            )}
            {booking.status === "PENDING" && (
              <Link
                href={`/booking/${booking.code}`}
                className="rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-blue-600 hover:text-blue-600"
              >
                Continue booking →
              </Link>
            )}
          </footer>
        </section>
      )}
    </div>
  );
}
