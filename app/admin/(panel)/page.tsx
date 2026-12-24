import Link from "next/link";
import { Suspense } from "react";

import { StatusBadge } from "@/components/site/status-badge";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminStats, getRecentBookings } from "@/lib/admin-data";
import { formatDateTime, formatUsd, passengerBreakdown } from "@/lib/format";

export default function AdminPage() {
  // Session + DB reads stream in behind a <Suspense> boundary (cacheComponents).
  return (
    <Suspense
      fallback={
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Loading dashboard…
        </p>
      }
    >
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  // Authoritative admin check — redirects to /admin/_/signin when unauthenticated.
  const session = await requireAdmin();
  const [stats, recentBookings] = await Promise.all([
    getAdminStats(),
    getRecentBookings(8),
  ]);

  const statCards = [
    { label: "Total bookings", value: String(stats.totalBookings) },
    { label: "Revenue (paid)", value: formatUsd(stats.revenueUsd) },
    { label: "Waiting confirmation", value: String(stats.bookingsByStatus.PAYMENT_PAID ?? 0) },
    { label: "Active products", value: String(stats.activeProducts) },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Signed in as {session.user.email}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <section
            key={card.label}
            className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              {card.label}
            </p>
            <p className="mt-1 text-2xl font-bold text-zinc-950 dark:text-zinc-50">
              {card.value}
            </p>
          </section>
        ))}
      </div>

      <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Recent bookings
          </h2>
          <Link
            href="/admin/bookings"
            className="text-xs font-semibold text-sky-600 hover:text-sky-700"
          >
            View all →
          </Link>
        </div>
        {recentBookings.length === 0 ? (
          <p className="px-5 py-6 text-sm text-zinc-500 dark:text-zinc-400">
            No bookings yet — they will appear here as customers check out.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-100 text-xs uppercase tracking-wide text-zinc-400 dark:border-zinc-900">
                  <th className="px-5 py-2.5 font-medium">Code</th>
                  <th className="px-5 py-2.5 font-medium">Service</th>
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 font-medium">Pax</th>
                  <th className="px-5 py-2.5 font-medium">Total</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
                {recentBookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-5 py-3">
                      <Link
                        href={`/admin/bookings/${booking.id}`}
                        className="font-mono text-xs font-semibold text-sky-600 hover:underline"
                      >
                        {booking.code}
                      </Link>
                    </td>
                    <td className="max-w-56 truncate px-5 py-3 text-zinc-700 dark:text-zinc-300">
                      {booking.productName}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-zinc-500 dark:text-zinc-400">
                      {formatDateTime(booking.serviceDate)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-zinc-500 dark:text-zinc-400">
                      {passengerBreakdown(booking.adults, booking.children, booking.infants)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                      {formatUsd(Number(booking.totalUsd))}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge value={booking.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {stats.topSellers.length > 0 && (
        <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
          <h2 className="border-b border-zinc-200 px-5 py-3 text-sm font-semibold text-zinc-950 dark:border-zinc-800 dark:text-zinc-50">
            Top products (paid bookings)
          </h2>
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
            {stats.topSellers.map((product, index) => (
              <li key={product.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="text-zinc-700 dark:text-zinc-300">
                  <span className="mr-2 font-bold text-zinc-300 dark:text-zinc-600">
                    #{index + 1}
                  </span>
                  {product.name}
                </span>
                <span className="text-xs text-zinc-400">
                  {product.count} booking{product.count === 1 ? "" : "s"} · {product.units} pax
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
