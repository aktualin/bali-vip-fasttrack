import { AddonBreakdown } from "@/components/site/checkout/addon-breakdown";
import { passengerCount } from "@/lib/booking-pricing";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PrintButton } from "@/components/site/print-button";
import { getBookingByVoucherCode } from "@/lib/bookings";
import { formatDateTime, formatUsd, passengerBreakdown } from "@/lib/format";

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
      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-2xl bg-zinc-100" />
        }
      >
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
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white print:border-solid">
      <header className="border-b border-slate-200 bg-white px-5 py-5 text-navy-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-blue-600">
              E-Voucher
            </p>
            <h1 className="text-xl font-bold">Bali VIP Fasttrack</h1>
          </div>
          <span className="rounded-full bg-emerald-50 text-emerald-700 px-3 py-1 text-xs font-bold uppercase tracking-wide">
            Confirmed
          </span>
        </div>
      </header>

      <div className="space-y-5 px-6 py-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Service
          </p>
          <p className="mt-0.5 text-lg font-bold text-zinc-950">
            {booking.productName}
          </p>
          <p className="text-sm text-zinc-500">
            {booking.product.locationLabel}
          </p>
        </div>

        <div className="grid gap-4 rounded-xl bg-zinc-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Booking code
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-zinc-950">
              {booking.code}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Voucher code
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-zinc-950">
              {booking.voucherCode}
            </p>
          </div>
          {booking.rentalStart ? (
            <>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Rental period
                </p>
                <p className="mt-0.5 font-medium text-zinc-900">
                  {formatDateTime(booking.rentalStart)} →{" "}
                  {formatDateTime(booking.rentalEnd!)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Package
                </p>
                <p className="mt-0.5 font-medium text-zinc-900">
                  {booking.rentalPackageName} · {booking.rentalDays} day(s) ·{" "}
                  {booking.rentalDriverOption === "SELF_DRIVE"
                    ? "Self-drive"
                    : "With Driver"}
                </p>
              </div>
            </>
          ) : (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Date & time
              </p>
              <p className="mt-0.5 font-medium text-zinc-900">
                {formatDateTime(booking.serviceDate)}
              </p>
            </div>
          )}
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
          {booking.locationAddress && (
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Location / Address</p>
              <p className="mt-0.5 font-medium text-zinc-900">{booking.locationAddress}</p>
            </div>
          )}
          {booking.addons.length > 0 && (
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Add-ons
              </p>
              <AddonBreakdown items={booking.addons} passengers={passengerCount(booking)} />
            </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total paid
            </p>
            <p className="mt-0.5 font-medium text-zinc-900">
              {formatUsd(Number(booking.totalUsd))}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Passenger names
          </p>
          <ul className="mt-2 grid gap-1 text-sm text-zinc-700 sm:grid-cols-2">
            {booking.passengers.map((pax) => (
              <li key={pax.id}>
                {pax.fullName}{" "}
                <span className="text-xs text-slate-500">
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
            {booking.product.category === "AIRPORT_SERVICE" && (
              <li>Allow at least 2.5 hours before international departure (2 hours for domestic flights).</li>
            )}
            <li>Contact our support team if your schedule changes.</li>
          </ul>
        </div>
      </div>

      <footer className="border-t border-zinc-100 px-6 py-4 text-center text-xs text-slate-500">
        © 2026 Bali VIP Fasttrack · Voucher issued{" "}
        {booking.voucherIssuedAt ? formatDateTime(booking.voucherIssuedAt) : ""}
        <PrintButton />
      </footer>
    </article>
  );
}
