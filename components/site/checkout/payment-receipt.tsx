import { ArrivalInstructions } from "@/components/site/arrival-info";
import Link from "next/link";

import { PrintButton } from "@/components/site/print-button";
import { formatUsd } from "@/lib/format";
import type { getBookingByCode } from "@/lib/bookings";

type BookingRow = NonNullable<Awaited<ReturnType<typeof getBookingByCode>>>;

function day(date: Date | null): string {
  if (!date) return "—";
  return date.toLocaleDateString("en-GB", {
    timeZone: "Asia/Makassar",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Paid-booking Result: an invoice-style receipt (tondest/reference layout) —
 * business header + PAID stamp, billed-to / issued-on, invoice total + number,
 * the settled payment line with a print action, and a "Payment Successful"
 * side panel with the voucher / tracking links. Rendered for step 4 once the
 * booking is PAYMENT_PAID (the Xendit return route / webhook settles first).
 */
export function PaymentReceipt({ booking }: { booking: BookingRow }) {
  const payment = booking.payments.find((p) => p.status === "PAID");
  const paid = payment?.status === "PAID";
  const name =
    [booking.contactFirstName, booking.contactLastName]
      .filter(Boolean)
      .join(" ") || "Guest";
  const method =
    payment?.provider === "PAYPAL"
      ? "PayPal"
      : "Credit / Debit Card · Xendit";
  const amount = Number(payment?.amountUsd ?? booking.totalUsd);

  return (
    <div className="checkout-grid">
      {/* Invoice document */}
      <section className="rounded-3xl border border-ivory-200 bg-white p-6 shadow-[0_10px_30px_#071b3314] sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-xl font-bold text-navy-900">
              Bali VIP Fasttrack
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Airport VIP services · Bali, Indonesia
            </p>
          </div>
          {paid && (
            <span
              aria-label="Paid"
              className="rotate-[-6deg] rounded-md border-2 border-emerald-500 px-3 py-1 font-display text-lg font-bold uppercase tracking-widest text-emerald-500"
            >
              Paid
            </span>
          )}
        </div>

        <dl className="mt-6 space-y-2 border-t border-slate-100 pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">To</dt>
            <dd className="font-semibold text-navy-900">{name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Issued on</dt>
            <dd>{day(payment?.paidAt ?? booking.createdAt)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Service date</dt>
            <dd>{day(booking.serviceDate)}</dd>
          </div>
        </dl>

        <h2 className="mt-6 font-display text-2xl font-bold text-navy-900">
          Invoice for {formatUsd(amount)}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Invoice <span className="font-mono font-semibold">{booking.code}</span>
          {payment && (
            <>
              {" "}
              · Order <span className="font-mono">{payment.orderId}</span>
            </>
          )}
        </p>
        <ArrivalInstructions booking={booking} />
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Thank you for choosing our services. Please review this invoice
          carefully and keep your booking code safe — you can check the status
          any time via My Booking.
        </p>

        <div className="mt-6 rounded-2xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-navy-900">
            {booking.productName}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {booking.product.locationLabel}
          </p>
          {payment && (
            <div
              className={`mt-3 rounded-xl border p-3 ${
                paid ? "border-emerald-500" : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold">{formatUsd(amount)}</span>
                <span className="text-slate-500">{day(payment.paidAt)}</span>
                <span
                  className={`font-semibold ${
                    paid ? "text-emerald-600" : "text-slate-500"
                  }`}
                >
                  {paid ? "Paid" : payment.status}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>{method}</span>
                <span className="flex items-center gap-1 print:hidden">
                  <PrintButton />
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Success side panel */}
      <aside className="grid h-fit gap-3.5 lg:sticky lg:top-6">
        <section className="checkout-card grid place-items-center gap-2 p-6 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-2xl text-emerald-500">
            ✓
          </span>
          <h2 className="font-display text-lg font-bold text-navy-900">
            Payment Successful
          </h2>
          <p className="text-sm text-slate-500">
            Booking <span className="font-mono font-semibold">{booking.code}</span>
          </p>
          <div className="print:hidden">
            <PrintButton />
          </div>
        </section>

        <section className="checkout-card p-4 text-sm">
          {booking.voucherCode ? (
            <>
              <p className="text-slate-600">
                Your booking is confirmed. View or print your voucher:
              </p>
              <Link
                href={`/voucher/${booking.voucherCode}`}
                className="primary-action mt-3"
              >
                View your voucher →
              </Link>
            </>
          ) : (
            <>
              <p className="text-slate-600">
                Awaiting confirmation from our operations team. Your voucher
                will appear once confirmed.
              </p>
              <Link
                href={`/cek-booking?code=${booking.code}`}
                className="mt-3 inline-block rounded-full bg-navy-900 px-5 py-2.5 text-sm font-semibold text-ivory-50 transition hover:bg-navy-800"
              >
                Track booking status →
              </Link>
            </>
          )}
        </section>
      </aside>
    </div>
  );
}
