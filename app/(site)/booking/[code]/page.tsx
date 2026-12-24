import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  AddonsStep,
  type AddonOptionDTO,
  type CheckoutSummaryDTO,
} from "@/components/site/checkout/addons-step";
import {
  DetailsForm,
  type DetailsFormInitial,
  type PassengerSlot,
} from "@/components/site/checkout/details-form";
import { PaymentStep } from "@/components/site/checkout/payment-step";
import {
  RentalDetailsForm,
  type RentalDetailsInitial,
} from "@/components/site/checkout/rental-details-form";
import { Stepper } from "@/components/site/checkout/stepper";
import { StatusBadge } from "@/components/site/status-badge";
import { getBookingByCode } from "@/lib/bookings";
import {
  formatDate,
  formatDateTime,
  formatUsd,
  passengerBreakdown,
} from "@/lib/format";
import { checkoutOrigin } from "@/lib/payments/xendit";
import { getUsdIdrRate, usdToIdr } from "@/lib/fx";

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

type BookingRow = NonNullable<Awaited<ReturnType<typeof getBookingByCode>>>;

/** Bali-local (WITA, UTC+8) parts of the service date, for form inputs. */
function baliDateParts(date: Date): { date: string; time: string } {
  const shifted = new Date(date.getTime() + 8 * 3600000).toISOString();
  return { date: shifted.slice(0, 10), time: shifted.slice(11, 16) };
}

function paxSubtotalUsd(booking: BookingRow): number {
  return (
    booking.adults * Number(booking.priceAdultUsd) +
    booking.children * Number(booking.priceChildUsd) +
    booking.infants * Number(booking.priceInfantUsd)
  );
}

/** Car-rental bookings: per-day rate × inclusive days (the "Sub Total"). */
function rentalSubtotalUsd(booking: BookingRow): number {
  return Number(booking.rentalPerDayUsd ?? 0) * (booking.rentalDays ?? 0);
}

function isRentalBooking(booking: BookingRow): boolean {
  return booking.rentalStart !== null;
}

function rentalDriverLabel(booking: BookingRow): string {
  return booking.rentalDriverOption === "SELF_DRIVE"
    ? "Self-drive"
    : "With Driver";
}

function airportLabel(booking: BookingRow): string {
  const { airport, locationLabel } = booking.product;
  return airport ? `${airport.code} — ${airport.name}` : locationLabel;
}

async function Checkout({ params }: Props) {
  const { code } = await params;
  const booking = await getBookingByCode(code);
  if (!booking) notFound();

  const latestPayment = booking.payments[0];
  const paymentPaid =
    booking.status !== "PENDING" && booking.status !== "CANCELLED";
  const hasAddons = booking.product.addons.length > 0;
  const rental = isRentalBooking(booking);

  // Step resolution (tondest wizard): Additional Service → Booking Form →
  // Payment → Result. Products without active add-ons skip step 1.
  let step: 1 | 2 | 3 | 4 = 4;
  if (booking.status === "CANCELLED") step = 4;
  else if (hasAddons && !booking.addonsCompletedAt) step = 1;
  else if (!booking.detailsCompletedAt) step = 2;
  else if (!paymentPaid) step = 3;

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
          <p className="text-xs uppercase tracking-widest text-slate-500">
            Booking code
          </p>
          <h1 className="font-mono text-2xl font-bold tracking-tight text-navy-900">
            {booking.code}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <StatusBadge value={booking.status} />
          <Stepper current={step} />
        </div>
      </div>

      {booking.testRates && (
        <p className="mt-3 text-xs text-amber-900">
          Test rates · Local preview only. No real charges.
        </p>
      )}

      <div className="mt-6">
        {booking.status === "CANCELLED" ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <div className="min-w-0">
              <CancelledNotice code={booking.code} />
            </div>
            <BookingSummary booking={booking} step={step} />
          </div>
        ) : step === 1 ? (
          <AddonsStep
            bookingCode={booking.code}
            addons={booking.product.addons.map(
              (addon): AddonOptionDTO => ({
                id: addon.id,
                name: addon.name,
                description: addon.description,
                priceUsd: Number(addon.priceUsd),
                groupName: addon.groupName,
                maxQuantity: addon.maxQuantity,
              }),
            )}
            initialQuantities={Object.fromEntries(
              booking.addons
                .filter((row) => row.addonId)
                .map((row) => [row.addonId as string, row.quantity]),
            )}
            summary={
              rental
                ? ({
                    productName: booking.productName,
                    airportLabel:
                      booking.product.carProfile?.area ??
                      booking.product.locationLabel,
                    dateTimeLabel: `${formatDate(booking.rentalStart!)} → ${formatDate(booking.rentalEnd!)}`,
                    passengerCaption: "Rental :",
                    passengerLabel: `${booking.rentalDays} day(s) · ${rentalDriverLabel(booking)}`,
                    subtotalUsd: rentalSubtotalUsd(booking),
                  } satisfies CheckoutSummaryDTO)
                : ({
                    productName: booking.productName,
                    airportLabel: airportLabel(booking),
                    dateTimeLabel: formatDateTime(booking.serviceDate),
                    passengerLabel: passengerBreakdown(
                      booking.adults,
                      booking.children,
                      booking.infants,
                    ),
                    subtotalUsd: paxSubtotalUsd(booking),
                  } satisfies CheckoutSummaryDTO)
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <div className="min-w-0">
              {step === 2 ? (
                rental ? (
                  <RentalDetailsForm
                    bookingCode={booking.code}
                    initial={rentalDetailsInitial(booking)}
                  />
                ) : (
                  <DetailsForm
                    bookingCode={booking.code}
                    slots={slots}
                    initial={detailsInitial(booking, slots, hasAddons)}
                  />
                )
              ) : step === 3 ? (
                <PaymentStepWrapper booking={booking} />
              ) : (
                <Confirmation booking={booking} />
              )}
            </div>
            <BookingSummary booking={booking} step={step} latestPayment={latestPayment} />
          </div>
        )}
      </div>
    </div>
  );
}

function detailsInitial(
  booking: BookingRow,
  slots: PassengerSlot[],
  hasAddons: boolean,
): DetailsFormInitial {
  // Saved traveler names by slot index: slots are ordered adults → children
  // → infants, so pick per type in encounter order.
  const namesByType: Record<PassengerSlot["type"], string[]> = {
    ADULT: [],
    CHILD: [],
    INFANT: [],
  };
  for (const pax of booking.passengers) namesByType[pax.type].push(pax.fullName);
  const seen: Record<PassengerSlot["type"], number> = {
    ADULT: 0,
    CHILD: 0,
    INFANT: 0,
  };
  const travelerNames: Record<number, string> = {};
  for (const slot of slots) {
    const name = namesByType[slot.type][seen[slot.type]++];
    if (name) travelerNames[slot.index] = name;
  }

  const parts = baliDateParts(booking.serviceDate);
  return {
    airportLabel: airportLabel(booking),
    locationAddress: booking.locationAddress ?? "",
    airline: booking.airline ?? "",
    flightNumber: booking.flightNumber ?? "",
    serviceDate: parts.date,
    serviceTime: parts.time,
    contactFirstName: booking.contactFirstName ?? "",
    contactLastName: booking.contactLastName ?? "",
    contactEmail: booking.contactEmail ?? "",
    phoneCountryCode: booking.phoneCountryCode,
    contactPhone: booking.contactPhone ?? "",
    notes: booking.notes ?? "",
    bookingForSelf: booking.bookingForSelf,
    travelerNames,
    minAdvanceHours: booking.product.minAdvanceHours,
    showBackToAddons: hasAddons,
  };
}

function rentalDetailsInitial(booking: BookingRow): RentalDetailsInitial {
  return {
    contactFirstName: booking.contactFirstName ?? "",
    contactLastName: booking.contactLastName ?? "",
    contactEmail: booking.contactEmail ?? "",
    phoneCountryCode: booking.phoneCountryCode,
    contactPhone: booking.contactPhone ?? "",
    notes: booking.notes ?? "",
    bookingForSelf: booking.bookingForSelf,
  };
}

/** Right sidebar for steps 2–4 ("Service Details", tondest-style). */
function BookingSummary({
  booking,
  step,
  latestPayment,
}: {
  booking: BookingRow;
  step: number;
  latestPayment?: BookingRow["payments"][number];
}) {
  const rental = isRentalBooking(booking);
  const subtotal = rental ? rentalSubtotalUsd(booking) : paxSubtotalUsd(booking);
  return (
    <aside className="form-panel h-fit lg:sticky lg:top-6">
      <h2 className="text-lg font-semibold text-navy-900">Service Details</h2>
      <p className="mt-4 border-t border-slate-100 pt-4 text-sm font-semibold text-navy-900">
        {booking.productName}
      </p>
      <p className="mt-1 text-sm text-slate-600">
        📍{" "}
        {rental
          ? (booking.product.carProfile?.area ?? booking.product.locationLabel)
          : airportLabel(booking)}
      </p>
      <dl className="mt-4 space-y-2.5 text-sm">
        {rental ? (
          <>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Package</dt>
              <dd className="text-right font-medium text-navy-900">
                {booking.rentalPackageName}
                {booking.rentalHoursPerDay
                  ? `, ${booking.rentalHoursPerDay}h/day`
                  : ""}
                {`, ${rentalDriverLabel(booking)}`}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Rent Start</dt>
              <dd className="text-right font-medium text-navy-900">
                {formatDateTime(booking.rentalStart!)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Duration</dt>
              <dd className="text-right font-medium text-navy-900">
                {booking.rentalDays} Day(s)
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Rent End</dt>
              <dd className="text-right font-medium text-navy-900">
                {formatDateTime(booking.rentalEnd!)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">
                Rental ({formatUsd(Number(booking.rentalPerDayUsd))} ×{" "}
                {booking.rentalDays})
              </dt>
              <dd className="text-right font-medium text-navy-900">
                {formatUsd(subtotal)}
              </dd>
            </div>
          </>
        ) : (
          <>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Date & time</dt>
              <dd className="text-right font-medium text-navy-900">
                {formatDateTime(booking.serviceDate)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Passengers</dt>
              <dd className="text-right font-medium text-navy-900">
                {passengerBreakdown(
                  booking.adults,
                  booking.children,
                  booking.infants,
                )}
              </dd>
            </div>
          </>
        )}
        {booking.flightNumber && (
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Flight</dt>
            <dd className="text-right font-medium text-navy-900">
              {booking.airline} {booking.flightNumber}
            </dd>
          </div>
        )}
        {booking.addons.map((addon) => (
          <div key={addon.id} className="flex justify-between gap-3">
            <dt className="text-slate-600">
              {addon.name}
              <span className="block text-[11px] text-slate-500">
                {formatUsd(Number(addon.unitPriceUsd))} × {addon.quantity}
              </span>
            </dt>
            <dd className="text-right font-medium text-navy-900">
              {formatUsd(Number(addon.unitPriceUsd) * addon.quantity)}
            </dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 border-t border-ivory-200 pt-2.5">
          <dt className="text-slate-600">Sub Total</dt>
          <dd className="font-medium text-navy-900">{formatUsd(subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="font-medium text-slate-600">Total</dt>
          <dd className="font-display text-lg font-semibold text-blue-600">
            {formatUsd(Number(booking.totalUsd))}
          </dd>
        </div>
      </dl>
      {step === 3 && (
        <p className="mt-3 text-xs text-slate-500">
          Full payment — no deposit.
        </p>
      )}
      {latestPayment && step >= 3 && (
        <div className="mt-4 flex items-center justify-between border-t border-ivory-200 pt-3">
          <span className="text-xs text-slate-500">Payment</span>
          <StatusBadge value={latestPayment.status} kind="payment" />
        </div>
      )}
    </aside>
  );
}

async function PaymentStepWrapper({ booking }: { booking: BookingRow }) {
  const totalUsd = Number(booking.totalUsd);
  const pending = booking.payments.find(
    (p) => p.status === "PENDING" && p.provider === "XENDIT",
  );
  const amount =
    pending?.amountIdr ?? usdToIdr(totalUsd, (await getUsdIdrRate()).rate);
  return (
    <PaymentStep
      bookingCode={booking.code}
      totalUsd={totalUsd}
      chargeAmountIdr={amount}
      configured={!!checkoutOrigin(booking.testRates)}
      hasPendingPayment={!!pending}
    />
  );
}

function Confirmation({ booking }: { booking: BookingRow }) {
  return (
    <div className="rounded-3xl border border-ivory-200 border-t-2 border-t-blue-500 bg-white p-6 shadow-[0_10px_30px_#071b3314]">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-900 text-2xl text-blue-300">
        ✓
      </div>
      <h2 className="mt-4 font-display text-xl font-semibold text-navy-900">
        Payment received — thank you!
      </h2>
      <p className="mt-2 text-sm leading-6 text-navy-900/60">
        Your booking{" "}
        <span className="font-mono font-semibold">{booking.code}</span> is now
        waiting for our operations team to confirm. This usually takes less than
        2 hours (24/7). Once confirmed, your voucher becomes available on the
        booking status page.
      </p>

      {booking.voucherCode ? (
        <Link
          href={`/voucher/${booking.voucherCode}`}
          className="primary-action mt-5"
        >
          View your voucher →
        </Link>
      ) : (
        <Link
          href={`/cek-booking?code=${booking.code}`}
          className="mt-5 inline-block rounded-full bg-navy-900 px-6 py-3 text-sm font-semibold text-ivory-50 transition hover:bg-navy-800"
        >
          Track booking status →
        </Link>
      )}

      <p className="mt-4 text-xs text-slate-500">
        Keep your booking code safe — you can check the status any time via My
        Booking.
      </p>
    </div>
  );
}

function CancelledNotice({ code }: { code: string }) {
  return (
    <div className="rounded-3xl border border-red-200 bg-red-50/60 p-6">
      <h2 className="font-display text-xl font-semibold text-navy-900">
        Booking cancelled
      </h2>
      <p className="mt-2 text-sm leading-6 text-navy-900/60">
        Booking <span className="font-mono font-semibold">{code}</span> has been
        cancelled. If you already paid, our team will contact you about the
        refund.
      </p>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-8 w-48 rounded bg-zinc-100" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="h-96 rounded-2xl bg-zinc-100" />
        <div className="h-64 rounded-2xl bg-zinc-100" />
      </div>
    </div>
  );
}
