import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AddonsStep } from "@/components/site/checkout/addons-step";
import { categories } from "@/lib/categories";
import { addonOption } from "@/lib/addon-catalog";
import {
  passengerCount,
  restoreSelection,
  serviceCents,
  usdCents,
  addonCents,
} from "@/lib/booking-pricing";
import {
  DetailsForm,
  type DetailsFormInitial,
  type PassengerSlot,
} from "@/components/site/checkout/details-form";
import { PaymentStep } from "@/components/site/checkout/payment-step";
import { ServiceSummary } from "@/components/site/checkout/summary";
import { RentalDetailsForm } from "@/components/site/checkout/rental-details-form";
import { Stepper } from "@/components/site/checkout/stepper";
import { StatusBadge } from "@/components/site/status-badge";
import { getBookingByCode } from "@/lib/bookings";
import { paypalOrigin } from "@/lib/payments/paypal";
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
    <div className="checkout bg-[#f4f6f8] px-4 pt-4 pb-14">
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

function airportLabel(booking: BookingRow): string {
  const { airport, locationLabel } = booking.product;
  return airport ? `${airport.code} — ${airport.name}` : locationLabel;
}

async function Checkout({ params }: Props) {
  const { code } = await params;
  const booking = await getBookingByCode(code);
  if (!booking) notFound();

  const latestPayment = booking.payments[0];
  const options = booking.product.addons.map(addonOption);
  const hasAddons = options.length > 0 || booking.addons.length > 0;
  const passengers = passengerCount(booking);

  // Step resolution (tondest wizard): Additional Service → Booking Form →
  // Payment → Result. Products without active add-ons skip step 1.
  let step: 1 | 2 | 3 | 4 = 4;
  if (booking.status !== "PENDING") step = 4;
  else if (
    hasAddons &&
    !booking.addonsCompletedAt &&
    !booking.detailsCompletedAt
  )
    step = 1;
  else if (!booking.detailsCompletedAt) step = 2;
  else step = 3;

  const slots: PassengerSlot[] = [];
  let index = 0;
  for (let i = 0; i < booking.adults; i++)
    slots.push({ index: index++, type: "ADULT", label: `Adult ${i + 1}` });
  for (let i = 0; i < booking.children; i++)
    slots.push({ index: index++, type: "CHILD", label: `Child ${i + 1}` });
  for (let i = 0; i < booking.infants; i++)
    slots.push({ index: index++, type: "INFANT", label: `Infant ${i + 1}` });

  const category = booking.product.category;
  const { label, path, directory } = categories[category];
  const parts = baliDateParts(booking.serviceDate);
  const day = booking.serviceDate.toLocaleDateString("en-GB", {
    timeZone: "Asia/Makassar",
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const rental = booking.rentalStart !== null;
  const rentalEndDay = booking.rentalEnd
    ? booking.rentalEnd.toLocaleDateString("en-GB", {
        timeZone: "Asia/Makassar",
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
  const rentalEndParts = booking.rentalEnd
    ? baliDateParts(booking.rentalEnd)
    : null;
  const summary = {
    productName: booking.productName,
    location: rental
      ? (booking.product.carProfile?.area ?? booking.product.locationLabel)
      : airportLabel(booking),
    dateTime: rental
      ? `${day} · ${parts.time} → ${rentalEndDay} · ${rentalEndParts?.time}`
      : `${day} · ${parts.time}`,
    passengers: rental
      ? `${booking.rentalPackageName ?? "Package"} · ${booking.rentalDays ?? 1} day(s) · ${
          booking.rentalDriverOption === "SELF_DRIVE" ? "Self-drive" : "With Driver"
        }`
      : `${category === "CAR_RENTAL" ? "1 car · " : ""}Adult: ${booking.adults} · Child: ${booking.children} · Infant: ${booking.infants}`,
    passengerCount: passengers,
    flight: booking.flightNumber
      ? [booking.airline, booking.flightNumber].filter(Boolean).join(" ")
      : null,
    subtotalCents:
      step === 1
        ? serviceCents(category, booking, booking)
        : usdCents(booking.totalUsd) - addonCents(booking.addons),
  };

  return (
    <div
      className={
        step === 1 ? "mx-auto max-w-[980px]" : "mx-auto max-w-[1136px]"
      }
    >
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-1 text-[13px] text-slate-500"
      >
        <Link href="/">Home</Link> ›<Link href={directory}>{label}</Link> ›
        <Link href={`${path}/${booking.product.slug}`}>
          {booking.productName}
        </Link>{" "}
        ›<strong>Booking</strong>
        <span className="ml-auto flex items-center gap-2">
          {booking.code} <StatusBadge value={booking.status} />
        </span>
      </nav>
      <Stepper current={step} />

      {booking.testRates && (
        <p className="mt-3 text-xs text-amber-900">
          Test rates · Local preview only. No real charges.
        </p>
      )}

      <div className="mt-6">
        {step === 1 ? (
          <AddonsStep
            bookingCode={booking.code}
            addons={options}
            initial={restoreSelection(options, booking.addons, passengers)}
            summary={summary}
          />
        ) : step === 2 ? (
          rental ? (
            <div className="checkout-grid">
              <RentalDetailsForm
                bookingCode={booking.code}
                initial={rentalDetailsInitial(booking)}
              />
              <ServiceSummary summary={summary} items={booking.addons}>
                <></>
              </ServiceSummary>
            </div>
          ) : (
            <DetailsForm
              bookingCode={booking.code}
              slots={slots}
              initial={detailsInitial(booking, slots, hasAddons)}
              summaryPanel={
                <ServiceSummary summary={summary} items={booking.addons}>
                  <button className="checkout-next" type="submit">
                    Continue to Payment
                  </button>
                </ServiceSummary>
              }
            />
          )
        ) : (
          <div className="checkout-grid">
            <div className="min-w-0">
              {booking.status === "CANCELLED" ? (
                <CancelledNotice code={booking.code} />
              ) : step === 3 ? (
                <PaymentStepWrapper booking={booking} />
              ) : (
                <Confirmation booking={booking} />
              )}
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
        )}
      </div>
    </div>
  );
}

function rentalDetailsInitial(booking: BookingRow) {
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
  for (const pax of booking.passengers)
    namesByType[pax.type].push(pax.fullName);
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
    isAirport: booking.product.category === "AIRPORT_SERVICE",
    requirePickup:
      booking.product.category === "CAR_RENTAL" ||
      booking.product.category === "TOUR_PACKAGE",
    arrival: /arrival/i.test(booking.product.slug),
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
        <span className="font-mono font-semibold">{booking.code}</span>{" "}
        {booking.voucherCode
          ? "has been confirmed. You can view or print your voucher below."
          : "is awaiting confirmation from our operations team. Your voucher will appear on the booking status page once confirmed."}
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
