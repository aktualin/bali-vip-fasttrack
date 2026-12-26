import { ArrivalInstructions } from "@/components/site/arrival-info";
import { AddonBreakdown } from "@/components/site/checkout/addon-breakdown";
import { passengerCount } from "@/lib/booking-pricing";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CircleAlert } from "lucide-react";

import { LookupForm } from "@/components/site/lookup-form";
import { StatusBadge } from "@/components/site/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getBookingByCode } from "@/lib/bookings";
import {
  formatDateTime,
  formatUsd,
  passengerBreakdown,
} from "@/lib/format";

export const metadata: Metadata = {
  title: "My Booking",
  description:
    "Enter your booking code to see your order and payment status, and access your voucher.",
};

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function CekBookingPage(props: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>My Booking</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-balance">
        Check your booking
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Enter the booking code from your confirmation to see your order &amp;
        payment status.
      </p>

      <Suspense
        fallback={
          <div className="mt-8 space-y-4">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-48 rounded-xl" />
          </div>
        }
      >
        <Lookup searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Lookup({ searchParams }: Props) {
  const params = await searchParams;
  const code = typeof params.code === "string" ? params.code.trim() : "";
  const booking = code ? await getBookingByCode(code) : null;
  const notFound = code !== "" && booking === null;

  return (
    <div className="mt-8 space-y-8">
      <LookupForm initialCode={code} />

      {notFound && (
        <Alert className="border-red-200 bg-red-50 text-red-600">
          <CircleAlert />
          <AlertDescription>
            No booking found for code{" "}
            <span className="font-mono font-semibold">{code}</span>. Check the
            code shown at checkout.
          </AlertDescription>
        </Alert>
      )}

      {booking && (
        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b bg-muted/50 px-5 py-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">
                Booking code
              </p>
              <p className="font-mono text-lg font-bold">{booking.code}</p>
            </div>
            <StatusBadge value={booking.status} />
          </CardHeader>

          <CardContent className="grid gap-x-8 gap-y-4 px-5 py-5 text-sm sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Service
              </p>
              <p className="mt-0.5 font-semibold">{booking.productName}</p>
              <ArrivalInstructions booking={booking} />
              <p className="text-muted-foreground">
                {booking.product.locationLabel}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Date &amp; time
              </p>
              <p className="mt-0.5 font-medium">
                {formatDateTime(booking.serviceDate)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Passengers
              </p>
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
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Flight
                </p>
                <p className="mt-0.5 font-medium">
                  {booking.airline} {booking.flightNumber}
                </p>
              </div>
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Total
              </p>
              <p className="mt-0.5 text-base font-bold">
                {formatUsd(Number(booking.totalUsd))}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Payment
              </p>
              <div className="mt-1">
                {booking.payments[0] ? (
                  <StatusBadge
                    value={booking.payments[0].status}
                    kind="payment"
                  />
                ) : (
                  <span className="text-muted-foreground">No payment yet</span>
                )}
              </div>
            </div>
          </CardContent>

          {booking.addons.length > 0 && (
            <div className="border-t px-5 py-4 text-sm">
              <h3 className="mb-2 font-semibold">Additional Details</h3>
              <AddonBreakdown
                items={booking.addons}
                passengers={passengerCount(booking)}
              />
            </div>
          )}
          {booking.passengers.length > 0 && (
            <div className="border-t px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Passenger names
              </p>
              <ul className="mt-2 space-y-1 text-sm">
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
          )}

          <CardFooter className="flex-wrap justify-between bg-muted/50 px-5 py-4">
            {booking.voucherCode ? (
              <Button asChild className="gap-1">
                <Link href={`/voucher/${booking.voucherCode}`}>
                  View voucher
                </Link>
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">
                Your voucher appears here once our team confirms the booking.
              </p>
            )}
            {booking.status === "PENDING" && (
              <Button asChild variant="outline" className="gap-1">
                <Link href={`/booking/${booking.code}`}>Continue booking</Link>
              </Button>
            )}
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
