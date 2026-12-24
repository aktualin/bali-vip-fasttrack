import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BookingStatusActions } from "@/components/admin/booking-status-actions";
import { StatusBadge } from "@/components/site/status-badge";
import { allowedStatuses } from "../actions";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminBooking } from "@/lib/admin-data";
import { formatDateTime, formatUsd } from "@/lib/format";

interface Props {
  params: Promise<{ id: string }>;
}

export default function AdminBookingDetailPage(props: Props) {
  return (
    <Suspense
      fallback={<p className="text-sm text-zinc-500">Loading booking…</p>}
    >
      <BookingDetail params={props.params} />
    </Suspense>
  );
}

async function BookingDetail({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const booking = await getAdminBooking(id);
  if (!booking) notFound();

  const allowed = await allowedStatuses(booking.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin/bookings"
            className="text-xs text-zinc-400 hover:text-sky-600"
          >
            ← All bookings
          </Link>
          <h1 className="mt-1 font-mono text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            {booking.code}
          </h1>
        </div>
        <StatusBadge value={booking.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              Service
            </h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-zinc-400">Product</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                  {booking.product.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-400">Service date</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                  {formatDateTime(booking.serviceDate)}
                </dd>
              </div>
              {booking.rentalStart && (
                <>
                  <div>
                    <dt className="text-xs text-zinc-400">Rental period</dt>
                    <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                      {formatDateTime(booking.rentalStart)} →{" "}
                      {formatDateTime(booking.rentalEnd!)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-zinc-400">Rental package</dt>
                    <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                      {booking.rentalPackageName} · {booking.rentalDays} day(s)
                      ·{" "}
                      {booking.rentalDriverOption === "SELF_DRIVE"
                        ? "Self-drive"
                        : "With Driver"}{" "}
                      · {formatUsd(Number(booking.rentalPerDayUsd))}/day
                    </dd>
                  </div>
                </>
              )}
              <div>
                <dt className="text-xs text-zinc-400">Flight</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                  {booking.airline && booking.flightNumber
                    ? `${booking.airline} ${booking.flightNumber}`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-400">Passengers</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                  {booking.adults} adult · {booking.children} child ·{" "}
                  {booking.infants} infant
                </dd>
              </div>
              {booking.addons.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-zinc-400">Add-ons</dt>
                  <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                    <ul className="mt-1 space-y-0.5">
                      {booking.addons.map((addon) => (
                        <li key={addon.id}>
                          {addon.name} — {formatUsd(Number(addon.unitPriceUsd))}{" "}
                          × {addon.quantity} ={" "}
                          {formatUsd(Number(addon.unitPriceUsd) * addon.quantity)}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
              {booking.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-zinc-400">Notes</dt>
                  <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                    {booking.notes}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              Passenger names
            </h2>
            {booking.passengers.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-400">
                Details not submitted yet (Booking Form step pending).
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-zinc-100 text-sm dark:divide-zinc-900">
                {booking.passengers.map((pax) => (
                  <li
                    key={pax.id}
                    className="flex items-center justify-between py-2"
                  >
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {pax.fullName}
                    </span>
                    <span className="text-xs text-zinc-400">
                      {pax.type.toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              Payments
            </h2>
            {booking.payments.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-400">No payment attempts yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {booking.payments.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-zinc-50 px-3 py-2 dark:bg-zinc-900"
                  >
                    <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {payment.orderId} · {payment.provider}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">
                        {formatUsd(Number(payment.amountUsd))}
                        {payment.amountIdr != null
                          ? ` (≈ IDR ${payment.amountIdr.toLocaleString("en-US")})`
                          : ""}
                      </span>
                      <StatusBadge value={payment.status} kind="payment" />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              Contact
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="text-xs text-zinc-400">Name</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                  {[booking.contactFirstName, booking.contactLastName]
                    .filter(Boolean)
                    .join(" ") || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-400">Email</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                  {booking.contactEmail ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-400">WhatsApp / phone</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                  {booking.contactPhone
                    ? `${booking.phoneCountryCode} ${booking.contactPhone}`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-400">Location / address</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                  {booking.locationAddress ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-400">Booked by</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                  {booking.bookingForSelf
                    ? "The guest themselves"
                    : "Someone else (booking for another person)"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              Voucher
            </h2>
            {booking.voucherCode ? (
              <div className="mt-3 text-sm">
                <p className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
                  {booking.voucherCode}
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Issued{" "}
                  {booking.voucherIssuedAt
                    ? formatDateTime(booking.voucherIssuedAt)
                    : ""}
                </p>
                <Link
                  href={`/voucher/${booking.voucherCode}`}
                  className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  View voucher →
                </Link>
              </div>
            ) : (
              <p className="mt-2 text-sm text-zinc-400">
                Not issued yet — confirming a paid booking generates it
                automatically.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              Status
            </h2>
            <div className="mt-3">
              <BookingStatusActions
                bookingId={booking.id}
                allowed={allowed}
                hasVoucher={Boolean(booking.voucherCode)}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
