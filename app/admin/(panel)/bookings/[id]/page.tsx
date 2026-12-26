import { AddonBreakdown } from "@/components/site/checkout/addon-breakdown";
import { passengerCount } from "@/lib/booking-pricing";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";

import { AdminPagination } from "@/components/admin/pagination";
import { BookingStatusActions } from "@/components/admin/booking-status-actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { TableSearch } from "@/components/admin/table-controls";
import { StatusBadge } from "@/components/site/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { allowedStatuses } from "../actions";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminBooking, getBookingPayments } from "@/lib/admin-data";
import { formatDateTime, formatUsd } from "@/lib/format";
import {
  adminTableQuery,
  parsePage,
  parseParam,
  parsePerPage,
} from "@/lib/pagination";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AdminBookingDetailPage(props: Props) {
  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-10 w-52" />
            <Skeleton className="h-64 rounded-xl" />
          </>
        }
      >
        <BookingDetail params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

async function BookingDetail({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  const booking = await getAdminBooking(id);
  if (!booking) notFound();

  const allowed = await allowedStatuses(booking.status);

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit text-xs text-muted-foreground">
        <Link href="/admin/bookings">
          <ArrowLeft /> All bookings
        </Link>
      </Button>

      <AdminPageHeader
        title={booking.code}
        description={booking.productName}
        actions={<StatusBadge value={booking.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="py-0">
            <CardHeader className="flex-row items-center justify-between border-b py-3.5">
              <CardTitle className="text-sm font-semibold">Service</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <DetailRow label="Product">{booking.productName}</DetailRow>
              <DetailRow label="Service date">
                {formatDateTime(booking.serviceDate)}
              </DetailRow>
              {booking.rentalStart && (
                <>
                  <DetailRow label="Rental period">
                    {formatDateTime(booking.rentalStart)} →{" "}
                    {formatDateTime(booking.rentalEnd!)}
                  </DetailRow>
                  <DetailRow label="Rental package">
                    {booking.rentalPackageName} · {booking.rentalDays} day(s) ·{" "}
                    {booking.rentalDriverOption === "SELF_DRIVE"
                      ? "Self-drive"
                      : "With Driver"}{" "}
                    · {formatUsd(Number(booking.rentalPerDayUsd))}/day
                  </DetailRow>
                </>
              )}
              <DetailRow label="Flight">
                {booking.airline && booking.flightNumber
                  ? `${booking.airline} ${booking.flightNumber}`
                  : "—"}
              </DetailRow>
              <DetailRow label="Passengers">
                {booking.adults} adult · {booking.children} child ·{" "}
                {booking.infants} infant
              </DetailRow>
              {booking.addons.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Add-ons</dt>
                  <dd className="font-medium">
                    <AddonBreakdown items={booking.addons} passengers={passengerCount(booking)} />
                  </dd>
                </div>
              )}
              <div className="sm:col-span-2 flex justify-between border-t pt-3 font-semibold">
                <dt>Booking total</dt>
                <dd>{formatUsd(Number(booking.totalUsd))}</dd>
              </div>
              {booking.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Notes</dt>
                  <dd className="font-medium">{booking.notes}</dd>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="py-0">
            <CardHeader className="flex-row items-center justify-between border-b py-3.5">
              <CardTitle className="text-sm font-semibold">
                Passenger names
              </CardTitle>
            </CardHeader>
            <CardContent>
              {booking.passengers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Details not submitted yet (Booking Form step pending).
                </p>
              ) : (
                <ul className="divide-y text-sm">
                  {booking.passengers.map((pax) => (
                    <li
                      key={pax.id}
                      className="flex items-center justify-between py-2"
                    >
                      <span className="font-medium">{pax.fullName}</span>
                      <span className="text-xs text-muted-foreground">
                        {pax.type.toLowerCase()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Own Suspense: this card reads the payment list's ?q=/?perPage= params. */}
          <Suspense fallback={<Skeleton className="h-52 rounded-xl" />}>
            <PaymentsCard
              bookingId={booking.id}
              searchParams={searchParams}
            />
          </Suspense>
        </div>

        <div className="space-y-6">
          <Card className="py-0">
            <CardHeader className="flex-row items-center justify-between border-b py-3.5">
              <CardTitle className="text-sm font-semibold">Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <DetailRow label="Name">
                {[booking.contactFirstName, booking.contactLastName]
                  .filter(Boolean)
                  .join(" ") || "—"}
              </DetailRow>
              <DetailRow label="Email">{booking.contactEmail ?? "—"}</DetailRow>
              <DetailRow label="WhatsApp / phone">
                {booking.contactPhone
                  ? `${booking.phoneCountryCode} ${booking.contactPhone}`
                  : "—"}
              </DetailRow>
              <DetailRow label="Location / address">
                {booking.locationAddress ?? "—"}
              </DetailRow>
              <DetailRow label="Booked by">
                {booking.bookingForSelf
                  ? "The guest themselves"
                  : "Someone else (booking for another person)"}
              </DetailRow>
            </CardContent>
          </Card>

          <Card className="py-0">
            <CardHeader className="flex-row items-center justify-between border-b py-3.5">
              <CardTitle className="text-sm font-semibold">Voucher</CardTitle>
            </CardHeader>
            <CardContent>
              {booking.voucherCode ? (
                <div className="text-sm">
                  <p className="font-mono font-semibold">
                    {booking.voucherCode}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Issued{" "}
                    {booking.voucherIssuedAt
                      ? formatDateTime(booking.voucherIssuedAt)
                      : ""}
                  </p>
                  <Button asChild size="sm" className="mt-3">
                    <Link href={`/voucher/${booking.voucherCode}`}>
                      View voucher
                      <ExternalLink data-icon="inline-end" />
                    </Link>
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Not issued yet — confirming a paid booking generates it
                  automatically.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="py-0">
            <CardHeader className="flex-row items-center justify-between border-b py-3.5">
              <CardTitle className="text-sm font-semibold">Status</CardTitle>
            </CardHeader>
            <CardContent>
              <BookingStatusActions
                bookingId={booking.id}
                allowed={allowed}
                hasVoucher={Boolean(booking.voucherCode)}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

async function PaymentsCard({
  bookingId,
  searchParams,
}: {
  bookingId: string;
  searchParams: Props["searchParams"];
}) {
  await requireAdmin();
  const params = await searchParams;
  const page = parsePage(params.page);
  const perPage = parsePerPage(params.perPage);
  const search = parseParam(params.q)?.slice(0, 80);
  const pathname = `/admin/bookings/${bookingId}`;
  const query = adminTableQuery(perPage, { q: search });

  const { items: payments, total } = await getBookingPayments(bookingId, {
    page,
    perPage,
    search,
  });

  return (
    <div className="space-y-3">
      <Card className="py-0">
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-3.5">
          <CardTitle className="text-sm font-semibold">Payments</CardTitle>
          <TableSearch
            pathname={pathname}
            query={query}
            value={search ?? ""}
            placeholder="Search order id…"
            className="w-56 sm:w-64"
          />
        </CardHeader>
        <CardContent className="p-0">
          {payments.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">
              {search
                ? "No payment attempts match your search."
                : "No payment attempts yet."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell className="font-mono text-xs">
                      {payment.orderId}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {payment.provider}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-medium">
                      {formatUsd(Number(payment.amountUsd))}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={payment.status} kind="payment" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AdminPagination
        page={page}
        perPage={perPage}
        total={total}
        pathname={pathname}
        query={query}
        unitLabel="payment attempts"
      />
    </div>
  );
}
