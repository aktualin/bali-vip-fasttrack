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
import { AdminPagination } from "@/components/admin/pagination";
import { TableSearch } from "@/components/admin/table-controls";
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
import { getAdminBookings, getAdminCharts, getAdminStats } from "@/lib/admin-data";
import { formatDateTime, formatUsd, passengerBreakdown } from "@/lib/format";
import {
  adminTableQuery,
  parsePage,
  parseParam,
  parsePerPage,
} from "@/lib/pagination";
import { cn } from "@/lib/utils";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function AdminPage(props: Props) {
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
        <Dashboard searchParams={props.searchParams} />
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

async function Dashboard({ searchParams }: Props) {
  // Authoritative admin check — redirects to /admin/_/signin when unauthenticated.
  const session = await requireAdmin();
  const [stats, charts] = await Promise.all([
    getAdminStats(),
    getAdminCharts(),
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

      {/* Own Suspense: this section reads ?q=/?perPage=/?page= (searchParams),
          the stats/charts above stay static under it. */}
      <Suspense
        fallback={
          <div className="space-y-3">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-8 w-64" />
          </div>
        }
      >
        <RecentBookings searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function RecentBookings({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;
  const page = parsePage(params.page);
  const perPage = parsePerPage(params.perPage);
  const search = parseParam(params.q)?.slice(0, 80);
  const query = adminTableQuery(perPage, { q: search });

  const { items: recentBookings, total } = await getAdminBookings(undefined, {
    page,
    perPage,
    search,
  });

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-3.5">
          <CardTitle className="text-sm font-semibold">Recent bookings</CardTitle>
          <div className="flex items-center gap-3">
            <TableSearch
              pathname="/admin"
              query={query}
              value={search ?? ""}
              placeholder="Search bookings…"
              className="w-56 sm:w-64"
            />
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link href="/admin/bookings">View all</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {recentBookings.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">
              {search
                ? "No bookings match your search."
                : "No bookings yet — they will appear here as customers check out."}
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

      <AdminPagination
        page={page}
        perPage={perPage}
        total={total}
        pathname="/admin"
        query={query}
        unitLabel="bookings"
      />
    </div>
  );
}
