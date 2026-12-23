import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PrintButton } from "@/components/site/print-button";
import { getBookingByVoucherCode } from "@/lib/bookings";
import {
  formatDateTime,
  formatUsd,
  passengerBreakdown,
} from "@/lib/format";

interface Props {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `Voucher ${code.toUpperCase()}` };
}

export default function VoucherPage(props: Props) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-zinc-100" />}>
        <Voucher params={props.params} />
      </Suspense>
    </div>
  );
}

async function Voucher({ params }: Props) {
  const { code } = await params;
  const booking = await getBookingByVoucherCode(code);
  if (!booking) notFound();

  return (
    <article className="overflow-hidden rounded-2xl border-2 border-dashed border-sky-300 bg-white print:border-solid">
      <header className="bg-sky-600 px-6 py-5 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-sky-100">
              E-Voucher
            </p>
            <h1 className="text-xl font-bold">Bali VIP Fasttrack</h1>
          </div>
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wide">
            Confirmed
          </span>
        </div>
      </header>

      <div className="space-y-5 px-6 py-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
            Service
          </p>
          <p className="mt-0.5 text-lg font-bold text-zinc-950">
            {booking.product.name}
          </p>
          <p className="text-sm text-zinc-500">{booking.product.locationLabel}</p>
        </div>

        <div className="grid gap-4 rounded-xl bg-zinc-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Booking code
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-zinc-950">
              {booking.code}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Voucher code
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-zinc-950">
              {booking.voucherCode}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Date & time
            </p>
            <p className="mt-0.5 font-medium text-zinc-900">
              {formatDateTime(booking.serviceDate)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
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
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                Flight
              </p>
              <p className="mt-0.5 font-medium text-zinc-900">
                {booking.airline} {booking.flightNumber}
              </p>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Total paid
            </p>
            <p className="mt-0.5 font-medium text-zinc-900">
              {formatUsd(Number(booking.totalUsd))}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
            Passenger names
          </p>
          <ul className="mt-2 grid gap-1 text-sm text-zinc-700 sm:grid-cols-2">
            {booking.passengers.map((pax) => (
              <li key={pax.id}>
                {pax.firstName} {pax.lastName}{" "}
                <span className="text-xs text-zinc-400">
                  ({pax.type.toLowerCase()})
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-800">
          <p className="font-bold">How to use this voucher</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>
              Present this voucher (screen or printout) to our agent at the
              meeting point.
            </li>
            <li>
              Arrive at least 2.5 hours before international departure (2 hours
              domestic).
            </li>
            <li>
              Contact our 24/7 WhatsApp support if your flight schedule changes.
            </li>
          </ul>
        </div>
      </div>

      <footer className="border-t border-zinc-100 px-6 py-4 text-center text-xs text-zinc-400">
        © 2026 Bali VIP Fasttrack · Voucher issued{" "}
        {booking.voucherIssuedAt ? formatDateTime(booking.voucherIssuedAt) : ""}
        <PrintButton />
      </footer>
    </article>
  );
}
