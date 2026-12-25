import { cancelOrder } from "@/app/(site)/booking/[code]/actions";
import { addonCents } from "@/lib/booking-pricing";
import type { CheckoutSummary } from "@/lib/checkout";
import { formatUsd } from "@/lib/format";
import type { getBookingByCode } from "@/lib/bookings";
import { StatusBadge } from "@/components/site/status-badge";

type BookingRow = NonNullable<Awaited<ReturnType<typeof getBookingByCode>>>;

function day(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    timeZone: "Asia/Makassar",
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Payment-page right column (tondest-style): Order Summary, the booking's
 * contact/order details, the live payment status, and a guest "Cancel this
 * order" action (server-action form, works without client JS).
 */
export function PaymentSummary({
  booking,
  summary,
}: {
  booking: BookingRow;
  summary: CheckoutSummary;
}) {
  const addonTotal = addonCents(booking.addons);
  const latestPayment = booking.payments[0];
  const action = cancelOrder.bind(null, booking.code);
  const name = [booking.contactFirstName, booking.contactLastName]
    .filter(Boolean)
    .join(" ");

  return (
    <aside className="grid h-fit gap-3.5 lg:sticky lg:top-6">
      <section className="checkout-card">
        <h2 className="p-4 font-bold">Order Summary</h2>
        <div className="border-y border-slate-100 p-4 text-[13px] leading-5 text-slate-700">
          <p className="text-[15px] font-bold text-gray-900">
            {summary.productName}
          </p>
          <p className="mt-1 text-slate-500">📍 {summary.location}</p>
          <p className="my-2">{summary.dateTime}</p>
          <p className="pl-2">{summary.passengers}</p>
        </div>
        <p className="flex justify-between px-4 pt-3 text-sm">
          Sub Total <span>{formatUsd(summary.subtotalCents / 100)}</span>
        </p>
        {addonTotal > 0 && (
          <p className="flex justify-between px-4 pt-1 text-sm">
            Add-ons <span>{formatUsd(addonTotal / 100)}</span>
          </p>
        )}
        <p className="flex justify-between border-t border-slate-100 p-4 font-bold">
          Total{" "}
          <span>{formatUsd((summary.subtotalCents + addonTotal) / 100)}</span>
        </p>
      </section>

      <section className="checkout-card">
        <h2 className="p-4 font-bold">Booking details</h2>
        <dl className="space-y-2 border-t border-slate-100 p-4 text-[13px] text-slate-700">
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Order ID</dt>
            <dd className="font-mono font-semibold">#{booking.code}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Booking date</dt>
            <dd>{day(booking.createdAt)}</dd>
          </div>
          {name && (
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Name</dt>
              <dd>{name}</dd>
            </div>
          )}
          {booking.contactEmail && (
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Email</dt>
              <dd className="break-all">{booking.contactEmail}</dd>
            </div>
          )}
          {booking.contactPhone && (
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Phone</dt>
              <dd>
                {booking.phoneCountryCode} {booking.contactPhone}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Service date</dt>
            <dd>{day(booking.serviceDate)}</dd>
          </div>
          {summary.flight && (
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Flight</dt>
              <dd>{summary.flight}</dd>
            </div>
          )}
          {booking.notes && (
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Note</dt>
              <dd className="text-right">{booking.notes}</dd>
            </div>
          )}
        </dl>
      </section>

      {latestPayment && (
        <div className="checkout-card flex items-center justify-between px-4 py-3">
          <span className="text-sm text-slate-600">Payment</span>
          <StatusBadge value={latestPayment.status} kind="payment" />
        </div>
      )}

      <form action={action}>
        <button
          type="submit"
          className="w-full text-center text-sm font-semibold text-red-600 underline-offset-2 hover:underline"
        >
          Cancel this order
        </button>
      </form>
    </aside>
  );
}
