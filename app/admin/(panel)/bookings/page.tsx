import { Suspense } from "react";
import Link from "next/link";

import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPagination } from "@/components/admin/pagination";
import { StatusBadge } from "@/components/site/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminBookings } from "@/lib/admin-data";
import { TableSearch } from "@/components/admin/table-controls";
import type { BookingStatus } from "@/lib/generated/prisma/enums";
import { formatDateTime, formatUsd, passengerBreakdown } from "@/lib/format";
import {
  adminTableQuery,
  pageHref,
  parsePage,
  parseParam,
  parsePerPage,
} from "@/lib/pagination";
import { cn } from "@/lib/utils";

const STATUS_TABS: { value: BookingStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "PAYMENT_PAID", label: "Paid" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AdminBookingsPage(props: Props) {
  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-64 rounded-xl" />
          </>
        }
      >
        <BookingsList searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function BookingsList({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;
  const statusParam =
    typeof params.status === "string" ? params.status : "ALL";
  const status = STATUS_TABS.some((tab) => tab.value === statusParam)
    ? (statusParam as BookingStatus | "ALL")
    : "ALL";
  const page = parsePage(params.page);
  const perPage = parsePerPage(params.perPage);
  const search = parseParam(params.q)?.slice(0, 80);

  const { items: bookings, total } = await getAdminBookings(
    status === "ALL" ? undefined : status,
    { page, perPage, search },
  );

  const query = adminTableQuery(perPage, {
    status: status === "ALL" ? undefined : status,
    q: search,
  });

  return (
    <>
      <AdminPageHeader
        title="Bookings"
        description="Guest bookings across all products."
      />

      <TableSearch
        pathname="/admin/bookings"
        query={query}
        value={search ?? ""}
        placeholder="Search code, service, guest name or email…"
      />

      {/* Image-1 style tab strip (link-based — server components, no JS). */}
      <div className="flex flex-wrap items-center gap-1 border-b">
        {STATUS_TABS.map((tab) => {
          const active = status === tab.value;
          return (
            <Link
              key={tab.value}
              href={pageHref(
                "/admin/bookings",
                adminTableQuery(perPage, {
                  status: tab.value === "ALL" ? undefined : tab.value,
                  q: search,
                }),
              )}
              className={cn(
                "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Service date</TableHead>
              <TableHead>Pax</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {bookings.map((booking) => (
              <TableRow key={booking.id}>
                <TableCell>
                  <Link
                    href={`/admin/bookings/${booking.id}`}
                    className="font-mono text-xs font-semibold underline-offset-2 hover:underline"
                  >
                    {booking.code}
                  </Link>
                </TableCell>
                <TableCell className="max-w-56 truncate text-muted-foreground">
                  {booking.productName}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatDateTime(booking.serviceDate)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {passengerBreakdown(
                    booking.adults,
                    booking.children,
                    booking.infants,
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap font-medium">
                  {formatUsd(Number(booking.totalUsd))}
                </TableCell>
                <TableCell>
                  {booking.payments[0] ? (
                    <StatusBadge
                      value={booking.payments[0].status}
                      kind="payment"
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <StatusBadge value={booking.status} />
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                  {formatDateTime(booking.createdAt)}
                </TableCell>
                <TableCell>
                  <Button asChild variant="ghost" size="sm" className="text-xs">
                    <Link href={`/admin/bookings/${booking.id}`}>View</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {bookings.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {search
                    ? "No bookings match your search."
                    : "No bookings with this status."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <AdminPagination
        page={page}
        perPage={perPage}
        total={total}
        pathname="/admin/bookings"
        query={query}
        unitLabel="bookings"
      />
    </>
  );
}
