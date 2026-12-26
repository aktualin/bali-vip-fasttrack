import { bookedArrival } from "@/lib/arrival-services";
import { ArrivalInstructions } from "@/components/site/arrival-info";
import { AddonBreakdown } from "@/components/site/checkout/addon-breakdown";
import { passengerCount } from "@/lib/booking-pricing";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PrintButton } from "@/components/site/print-button";
import { StatusBadge } from "@/components/site/status-badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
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
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 print:py-2">
      <Suspense
        fallback={
          <Card role="status" aria-label="Loading voucher" className="h-96 animate-pulse bg-muted py-0" />
        }
      >
        <Voucher params={props.params} />
      </Suspense>
    </div>
  );
}

const FIELD_LABEL =
  "text-[11px] font-semibold uppercase tracking-wider text-muted-foreground";

async function Voucher({ params }: Props) {
  const { code } = await params;
  const booking = await getBookingByVoucherCode(code);
  if (!booking) notFound();
  const arrival = bookedArrival(booking);

  return (
    <article className="wrap-anywhere">
      <Card className="gap-0 overflow-hidden py-0 shadow-sm print:shadow-none">
        {/* Ticket head */}
        <CardHeader className="flex-row items-center justify-between gap-3 border-b border-dashed px-5 py-5 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              E-Voucher
            </p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight">
              Bali VIP Fasttrack
            </h1>
          </div>
          <StatusBadge value="CONFIRMED" kind="booking" />
        </CardHeader>

        {/* Ticket body */}
        <CardContent className="space-y-6 px-5 py-6 sm:px-6 print:space-y-2 print:py-2">
          <div>
            <p className={FIELD_LABEL}>Service</p>
            <p className="mt-0.5 text-lg font-semibold">
              {booking.productName}
            </p>
            <p className="text-sm text-muted-foreground">
              {booking.product.locationLabel}
            </p>
          </div>

          <div className="grid gap-4 rounded-xl bg-muted/60 p-4 text-sm sm:grid-cols-2 print:bg-transparent print:p-0 print:gap-2">
            <div>
              <p className={FIELD_LABEL}>Booking code</p>
              <p className="mt-0.5 font-mono text-base font-bold">
                {booking.code}
              </p>
            </div>
            <div>
              <p className={FIELD_LABEL}>Voucher code</p>
              <p className="mt-0.5 font-mono text-base font-bold">
                {booking.voucherCode}
              </p>
            </div>
            {booking.rentalStart ? (
              <>
                <div>
                  <p className={FIELD_LABEL}>Rental period</p>
                  <p className="mt-0.5 font-medium">
                    {formatDateTime(booking.rentalStart)} →{" "}
                    {formatDateTime(booking.rentalEnd!)}
                  </p>
                </div>
                <div>
                  <p className={FIELD_LABEL}>Package</p>
                  <p className="mt-0.5 font-medium">
                    {booking.rentalPackageName} · {booking.rentalDays} day(s) ·{" "}
                    {booking.rentalDriverOption === "SELF_DRIVE"
                      ? "Self-drive"
                      : "With Driver"}
                  </p>
                </div>
              </>
            ) : (
              <div>
                <p className={FIELD_LABEL}>
                  {arrival ? "Scheduled arrival (WITA)" : "Date & time"}
                </p>
                <p className="mt-0.5 font-medium">
                  {formatDateTime(booking.serviceDate)}
                </p>
              </div>
            )}
            <div>
              <p className={FIELD_LABEL}>Passengers</p>
              <p className="mt-0.5 font-medium">
                {passengerBreakdown(
                  booking.adults,
                  booking.children,
                  booking.infants,
                )}
              </p>
            </div>
            {booking.flightNumber && (
              <div>
                <p className={FIELD_LABEL}>Flight</p>
                <p className="mt-0.5 font-medium">
                  {booking.airline} {booking.flightNumber}
                </p>
              </div>
            )}
            {booking.locationAddress && (
              <div className="sm:col-span-2">
                <p className={FIELD_LABEL}>
                  {arrival ? "Transfer destination" : "Location / Address"}
                </p>
                <p className="mt-0.5 font-medium">{booking.locationAddress}</p>
              </div>
            )}
            {booking.addons.length > 0 && (
              <div className="sm:col-span-2">
                <p className={FIELD_LABEL}>Add-ons</p>
                <AddonBreakdown
                  items={booking.addons}
                  passengers={passengerCount(booking)}
                />
              </div>
            )}
            <div>
              <p className={FIELD_LABEL}>Total paid</p>
              <p className="mt-0.5 font-semibold">
                {formatUsd(Number(booking.totalUsd))}
              </p>
            </div>
          </div>

          <div>
            <p className={FIELD_LABEL}>Passenger names</p>
            <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
              {booking.passengers.map((pax) => (
                <li key={pax.id}>
                  {pax.fullName}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({pax.type.toLowerCase()})
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {arrival && (
            <div>
              <p className={FIELD_LABEL}>Payment status</p>
              <p>
                {booking.payments.some((p) => p.status === "PAID")
                  ? "Paid"
                  : "Check booking status"}
              </p>
              <ArrivalInstructions booking={booking} voucher />
            </div>
          )}
          <div className="print:break-inside-avoid rounded-xl border border-amber-200 bg-amber-50 p-4 text-left text-xs leading-5 text-amber-800">
            <p className="font-bold">How to use this voucher</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>
                Present this voucher (screen or printout) to our agent at the
                meeting point.
              </li>
              {!arrival &&
                booking.product.slug !==
                  "meet-greet-arrival-with-transfer-dps" &&
                booking.product.category === "AIRPORT_SERVICE" && (
                  <li>
                    Allow at least 2.5 hours before international departure (2
                    hours for domestic flights).
                  </li>
                )}
              <li>Contact our support team if your schedule changes.</li>
            </ul>
          </div>
        </CardContent>

        <CardFooter className="justify-center border-t border-dashed px-6 py-4 text-center text-xs text-muted-foreground">
          <p>
            © 2026 Bali VIP Fasttrack · Voucher issued{" "}
            {booking.voucherIssuedAt
              ? formatDateTime(booking.voucherIssuedAt)
              : ""}
          </p>
          <PrintButton />
        </CardFooter>
      </Card>
    </article>
  );
}
