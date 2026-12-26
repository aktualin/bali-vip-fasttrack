import { bookedArrival } from "@/lib/arrival-services";
import { AddonBreakdown } from "./addon-breakdown";
import { ArrivalInstructions } from "@/components/site/arrival-info";
import { MapPin } from "lucide-react";

import { cancelOrder } from "@/app/(site)/booking/[code]/actions";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  const arrival = bookedArrival(booking);
  const addonTotal = addonCents(booking.addons);
  const latestPayment = booking.payments[0];
  const action = cancelOrder.bind(null, booking.code);
  const name = [booking.contactFirstName, booking.contactLastName]
    .filter(Boolean)
    .join(" ");

  return (
    <aside className="grid h-fit gap-3.5 lg:sticky lg:top-6">
      <Card>
        <CardHeader>
          <CardTitle>Order Summary</CardTitle>
        </CardHeader>
        <CardContent className="border-y py-4 text-[13px] leading-5">
          <p className="text-[15px] font-semibold text-card-foreground">
            {summary.productName}
          </p>
          <p className="mt-1 flex items-start gap-1 text-muted-foreground">
            <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {summary.location}
          </p>
          {arrival ? (
            <>
              <ArrivalInstructions booking={booking} />
              {booking.specialRequests && (
                <p className="wrap-anywhere">
                  Special requests · {booking.specialRequests}
                </p>
              )}
              <AddonBreakdown
                items={booking.addons}
                passengers={summary.passengerCount}
              />
            </>
          ) : (
            <p className="my-2">{summary.dateTime}</p>
          )}
          <p className="pl-2">{summary.passengers}</p>
        </CardContent>
        <p className="flex justify-between px-4 pt-3 text-sm">
          Sub Total <span>{formatUsd(summary.subtotalCents / 100)}</span>
        </p>
        {addonTotal > 0 && (
          <p className="flex justify-between px-4 pt-1 text-sm">
            Add-ons <span>{formatUsd(addonTotal / 100)}</span>
          </p>
        )}
        <CardFooter className="justify-between font-semibold">
          Total{" "}
          <span>{formatUsd((summary.subtotalCents + addonTotal) / 100)}</span>
        </CardFooter>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader>
          <CardTitle>Booking details</CardTitle>
        </CardHeader>
        <dl className="space-y-2 border-t px-4 pb-4 text-[13px]">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Order ID</dt>
            <dd className="font-mono font-semibold">#{booking.code}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Booking date</dt>
            <dd>{day(booking.createdAt)}</dd>
          </div>
          {name && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Name</dt>
              <dd>{name}</dd>
            </div>
          )}
          {booking.contactEmail && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Email</dt>
              <dd className="break-all">{booking.contactEmail}</dd>
            </div>
          )}
          {booking.contactPhone && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Phone</dt>
              <dd>
                {booking.phoneCountryCode} {booking.contactPhone}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Service date</dt>
            <dd>{day(booking.serviceDate)}</dd>
          </div>
          {summary.flight && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Flight</dt>
              <dd>{summary.flight}</dd>
            </div>
          )}
          {!arrival && booking.notes && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Note</dt>
              <dd className="text-right">{booking.notes}</dd>
            </div>
          )}
        </dl>
      </Card>

      {latestPayment && (
        <Card
          size="sm"
          className="flex-row items-center justify-between px-4 py-3"
        >
          <span className="text-sm text-muted-foreground">Payment</span>
          <StatusBadge value={latestPayment.status} kind="payment" />
        </Card>
      )}

      <form action={action}>
        <Button
          type="submit"
          variant="link"
          className="w-full text-sm font-semibold text-destructive"
        >
          Cancel this order
        </Button>
      </form>
    </aside>
  );
}
