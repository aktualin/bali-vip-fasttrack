import { Suspense, type ComponentType } from "react";
import Link from "next/link";
import {
  CircleCheck,
  DollarSign,
  Package,
  ReceiptText,
} from "lucide-react";

import {
  BookingsDailyChart,
  CategoryRevenueChart,
  RevenueChart,
  StatusDonut,
  TopProductsChart,
} from "@/components/admin/charts";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/site/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminCharts, getAdminStats, getRecentBookings } from "@/lib/admin-data";
import { formatDateTime, formatUsd, passengerBreakdown } from "@/lib/format";
import { ADMIN_PER_PAGE } from "@/lib/pagination";
import { cn } from "@/lib/utils";

export default function AdminPage() {
  // Session + DB reads stream in behind a <Suspense> boundary (cacheComponents).
  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-10 w-52" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-xl" />
              ))}
            </div>
          </div>
        }
      >
        <Dashboard />
      </Suspense>
    </div>
  );
}

type StatCard = {
  label: string;
  value: string;
  caption: string;
  icon: ComponentType<{ className?: string }>;
  iconClass: string;
};

function StatTile({ card }: { card: StatCard }) {
  const Icon = card.icon;
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex-row items-center gap-2 px-5 pt-4">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-lg",
            card.iconClass,
          )}
        >
          <Icon className="size-4" />
        </span>
        <CardTitle className="text-sm font-medium">{card.label}</CardTitle>
      </CardHeader>
      <CardContent className="px-5 pb-4">
        <p className="text-3xl font-bold tabular-nums tracking-tight">
          {card.value}
        </p>
        <CardDescription className="mt-1 text-xs">{card.caption}</CardDescription>
      </CardContent>
    </Card>
  );
}

async function Dashboard() {
  // Authoritative admin check — redirects to /admin/_/signin when unauthenticated.
  const session = await requireAdmin();
  const [stats, charts, recentBookings] = await Promise.all([
    getAdminStats(),
    getAdminCharts(),
    getRecentBookings(ADMIN_PER_PAGE),
  ]);

  const statCards: StatCard[] = [
    {
      label: "Total bookings",
      value: String(stats.totalBookings),
      caption: "All time",
      icon: ReceiptText,
      iconClass: "bg-zinc-100 text-zinc-700",
    },
    {
      label: "Revenue (paid)",
      value: formatUsd(stats.revenueUsd),
      caption: "Paid bookings",
      icon: DollarSign,
      iconClass: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "Waiting confirmation",
      value: String(stats.bookingsByStatus.PAYMENT_PAID ?? 0),
      caption: "Action needed",
      icon: CircleCheck,
      iconClass: "bg-red-100 text-red-600",
    },
    {
      label: "Active products",
      value: String(stats.activeProducts),
      caption: "Published catalog",
      icon: Package,
      iconClass: "bg-blue-100 text-blue-700",
    },
  ];

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description={`Signed in as ${session.user.email}`}
        actions={
          <Button asChild size="sm">
            <Link href="/admin/bookings?status=PAYMENT_PAID">Review paid</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <StatTile key={card.label} card={card} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RevenueChart data={charts.revenueMonthly} />
        <BookingsDailyChart data={charts.bookingsDaily} />
        <StatusDonut data={charts.statusDistribution} />
        <CategoryRevenueChart data={charts.revenueByCategory} />
      </div>

      {charts.topProducts.length > 0 && <TopProductsChart data={charts.topProducts} />}

      <Card>
        <CardHeader className="flex-row items-center justify-between border-b py-3.5">
          <CardTitle className="text-sm font-semibold">Recent bookings</CardTitle>
          <Button asChild variant="ghost" size="sm" className="text-xs">
            <Link href="/admin/bookings">View all</Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {recentBookings.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">
              No bookings yet — they will appear here as customers check out.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Pax</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentBookings.map((booking) => (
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
                      {passengerBreakdown(booking.adults, booking.children, booking.infants)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-medium">
                      {formatUsd(Number(booking.totalUsd))}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={booking.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
