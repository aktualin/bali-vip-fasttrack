import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AddonsStep } from "@/components/site/checkout/addons-step";
import { CheckoutBreadcrumb } from "@/components/site/checkout/breadcrumb";
import { CheckoutSkeleton } from "@/components/site/checkout/skeleton";
import { categories } from "@/lib/categories";
import { addonOption } from "@/lib/addon-catalog";
import { passengerCount, restoreSelection } from "@/lib/booking-pricing";
import {
  airportLabel,
  baliDateParts,
  buildCheckoutSummary,
  checkoutStep,
  paymentsPath,
} from "@/lib/checkout";
import {
  DetailsForm,
  type DetailsFormInitial,
  type PassengerSlot,
} from "@/components/site/checkout/details-form";
import { ServiceSummary } from "@/components/site/checkout/summary";
import { RentalDetailsForm } from "@/components/site/checkout/rental-details-form";
import { Stepper } from "@/components/site/checkout/stepper";
import { StatusBadge } from "@/components/site/status-badge";
import { getBookingByCode } from "@/lib/bookings";

interface Props {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `Booking ${code.toUpperCase()}` };
}

export default function BookingPage(props: Props) {
  return (
    <div className="bg-muted/40 px-4 pt-4 pb-14">
      <Suspense fallback={<CheckoutSkeleton />}>
        <Checkout params={props.params} />
      </Suspense>
    </div>
  );
}

type BookingRow = NonNullable<Awaited<ReturnType<typeof getBookingByCode>>>;

async function Checkout({ params }: Props) {
  const { code } = await params;
  const booking = await getBookingByCode(code);
  if (!booking) notFound();

  const latestPayment = booking.payments[0];
  const options = booking.product.addons.map(addonOption);
  const hasAddons = options.length > 0 || booking.addons.length > 0;
  const passengers = passengerCount(booking);

  // Step resolution (tondest wizard): Additional Service → Booking Form →
  // Payment → Result. Products without active add-ons skip step 1. The
  // Payment step has its own URL — hand over to /booking/[code]/payments.
  const step = checkoutStep({
    status: booking.status,
    addonsCompletedAt: booking.addonsCompletedAt,
    detailsCompletedAt: booking.detailsCompletedAt,
    hasAddons,
  });
  if (step === 3) redirect(paymentsPath(booking.code));

  const slots: PassengerSlot[] = [];
  let index = 0;
  for (let i = 0; i < booking.adults; i++)
    slots.push({ index: index++, type: "ADULT", label: `Adult ${i + 1}` });
  for (let i = 0; i < booking.children; i++)
    slots.push({ index: index++, type: "CHILD", label: `Child ${i + 1}` });
  for (let i = 0; i < booking.infants; i++)
    slots.push({ index: index++, type: "INFANT", label: `Infant ${i + 1}` });

  const { label, path, directory } = categories[booking.product.category];
  const rental = booking.rentalStart !== null;
  const summary = buildCheckoutSummary(booking, step);

  return (
    <div
      className={
        step === 1 ? "mx-auto max-w-[980px]" : "mx-auto max-w-[1136px]"
      }
    >
      <CheckoutBreadcrumb
        directory={directory}
        label={label}
        productPath={`${path}/${booking.product.slug}`}
        productName={booking.productName}
        code={booking.code}
        status={booking.status}
      />
      <Stepper current={step} />

      {booking.testRates && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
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
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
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
                  <Button type="submit" className="w-full">
                    Continue to Payment
                  </Button>
                </ServiceSummary>
              }
            />
          )
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0">
              {booking.status === "CANCELLED" ? (
                <CancelledNotice code={booking.code} />
              ) : (
                <Confirmation booking={booking} />
              )}
            </div>
            <ServiceSummary summary={summary} items={booking.addons}>
              {latestPayment && (
                <Card
                  size="sm"
                  className="flex-row items-center justify-between px-4 py-3"
                >
                  <span className="text-sm text-muted-foreground">Payment</span>
                  <StatusBadge value={latestPayment.status} kind="payment" />
                </Card>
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

function Confirmation({ booking }: { booking: BookingRow }) {
  return (
    <Card className="p-6">
      <div className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Check className="size-6" aria-hidden />
      </div>
      <h2 className="mt-4 text-xl font-semibold tracking-tight">
        Payment received — thank you!
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Your booking{" "}
        <span className="font-mono font-semibold text-foreground">{booking.code}</span>{" "}
        {booking.voucherCode
          ? "has been confirmed. You can view or print your voucher below."
          : "is awaiting confirmation from our operations team. Your voucher will appear on the booking status page once confirmed."}
      </p>

      {booking.voucherCode ? (
        <Button asChild className="mt-5 gap-1.5">
          <Link href={`/voucher/${booking.voucherCode}`}>
            View your voucher
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
      ) : (
        <Button asChild className="mt-5 gap-1.5">
          <Link href={`/cek-booking?code=${booking.code}`}>
            Track booking status
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Keep your booking code safe — you can check the status any time via My
        Booking.
      </p>
    </Card>
  );
}

function CancelledNotice({ code }: { code: string }) {
  return (
    <div className="rounded-xl bg-red-50/60 p-6 ring-1 ring-red-200">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">
        Booking cancelled
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Booking <span className="font-mono font-semibold text-foreground">{code}</span>{" "}
        has been cancelled. If you already paid, our team will contact you about
        the refund.
      </p>
    </div>
  );
}
