import Link from "next/link";
import { Suspense } from "react";

import { AdminPagination } from "@/components/admin/pagination";
import { StatusBadge } from "@/components/site/status-badge";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminBookings } from "@/lib/admin-data";
import type { BookingStatus } from "@/lib/generated/prisma/enums";
import { formatDateTime, formatUsd, passengerBreakdown } from "@/lib/format";
import { ADMIN_PER_PAGE, parsePage } from "@/lib/pagination";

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
    <Suspense
      fallback={<p className="text-sm text-zinc-500">Loading bookings…</p>}
    >
      <BookingsList searchParams={props.searchParams} />
    </Suspense>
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

  const { items: bookings, total } = await getAdminBookings(
    status === "ALL" ? undefined : status,
    { page, perPage: ADMIN_PER_PAGE },
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        Bookings
      </h1>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <Link
            key={tab.value}
            href={
              tab.value === "ALL"
                ? "/admin/bookings"
                : `/admin/bookings?status=${tab.value}`
            }
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              status === tab.value
                ? "bg-sky-600 text-white"
                : "border border-zinc-300 text-zinc-600 hover:border-sky-600 hover:text-sky-600 dark:border-zinc-700 dark:text-zinc-400"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-xs uppercase tracking-wide text-zinc-400 dark:border-zinc-900">
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Service</th>
              <th className="px-4 py-3 font-medium">Service date</th>
              <th className="px-4 py-3 font-medium">Pax</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Payment</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
            {bookings.map((booking) => (
              <tr
                key={booking.id}
                className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
              >
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/bookings/${booking.id}`}
                    className="font-mono text-xs font-semibold text-sky-600 hover:underline"
                  >
                    {booking.code}
                  </Link>
                </td>
                <td className="max-w-56 truncate px-4 py-3 text-zinc-700 dark:text-zinc-300">
                  {booking.productName}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-zinc-500 dark:text-zinc-400">
                  {formatDateTime(booking.serviceDate)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-zinc-500 dark:text-zinc-400">
                  {passengerBreakdown(
                    booking.adults,
                    booking.children,
                    booking.infants,
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                  {formatUsd(Number(booking.totalUsd))}
                </td>
                <td className="px-4 py-3">
                  {booking.payments[0] ? (
                    <StatusBadge
                      value={booking.payments[0].status}
                      kind="payment"
                    />
                  ) : (
                    <span className="text-xs text-zinc-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge value={booking.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-400">
                  {formatDateTime(booking.createdAt)}
                </td>
              </tr>
            ))}
            {bookings.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-sm text-zinc-400"
                >
                  No bookings with this status.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AdminPagination
        page={page}
        perPage={ADMIN_PER_PAGE}
        total={total}
        pathname="/admin/bookings"
        query={{ status: status === "ALL" ? undefined : status }}
        unitLabel="bookings"
      />
    </div>
  );
}
