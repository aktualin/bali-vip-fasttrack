"use client";

import type { ReactNode } from "react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Dashboard charts (Recharts). Pure client components fed plain,
 * pre-bucketed data from the server page — nothing here reads cookies,
 * searchParams or Date.now(), so cacheComponents prerendering is safe.
 *
 * Chart math/props are unchanged; colors target the neutral radix-nova theme
 * via CSS vars. Single-series time charts use a mid chart slot; the status
 * donut uses categorical slots 1-5 in the validated fixed order (never
 * cycled); magnitude bars stay one-hue because identity is already on the
 * axis. 2px lines, 4px rounded data-ends, hairline grid.
 */

const PRIMARY = "var(--chart-3)";
const CATEGORY_SLOTS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];
const GRID = "var(--border)";
const AXIS = "var(--border)";
const INK = "var(--muted-foreground)";

const tooltipStyle = {
  contentStyle: {
    borderRadius: 10,
    border: "1px solid var(--border)",
    boxShadow: "0 5px 22px #18376114",
    fontSize: 12,
  },
  labelStyle: { color: "var(--foreground)", fontWeight: 600 },
} as const;

function usd(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <Card className="py-0">
      <CardHeader className="gap-0.5 border-b py-3.5">
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
        <CardDescription className="text-xs">{subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="h-64 w-full px-2 py-3">{children}</CardContent>
    </Card>
  );
}

export type MonthlyPoint = { month: string; revenueUsd: number; bookings: number };
export type DailyPoint = { date: string; count: number };
export type StatusSlice = { name: string; value: number };
export type CategoryPoint = { category: string; revenueUsd: number };
export type TopProduct = { name: string; revenueUsd: number; category: string };

const CATEGORY_LABELS: Record<string, string> = {
  AIRPORT_SERVICE: "Airport service",
  CAR_RENTAL: "Car rental",
  TOUR_PACKAGE: "Tour package",
  ACTIVITY: "Activity",
};

function monthLabel(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return `${new Date(year, m - 1, 1).toLocaleDateString("en-US", { month: "short" })} '${String(year).slice(2)}`;
}

function dayLabel(date: string): string {
  const [year, m, d] = date.split("-").map(Number);
  return new Date(year, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function RevenueChart({ data }: { data: MonthlyPoint[] }) {
  return (
    <ChartCard title="Revenue (12 months)" subtitle="Paid bookings, USD per calendar month">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: -8 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={monthLabel}
            tick={{ fill: INK, fontSize: 11 }}
            stroke={AXIS}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v: number) => usd(v)}
            tick={{ fill: INK, fontSize: 11 }}
            stroke={AXIS}
            tickLine={false}
            width={72}
          />
          <Tooltip
            {...tooltipStyle}
            labelFormatter={(month) => monthLabel(String(month))}
            formatter={(value) => [usd(Number(value)), "Revenue"]}
          />
          <Line
            type="monotone"
            dataKey="revenueUsd"
            stroke={PRIMARY}
            strokeWidth={2}
            dot={{ r: 3, fill: PRIMARY, strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function BookingsDailyChart({ data }: { data: DailyPoint[] }) {
  return (
    <ChartCard title="Bookings per day (30 days)" subtitle="Every status, created-date buckets">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={dayLabel}
            interval={4}
            tick={{ fill: INK, fontSize: 11 }}
            stroke={AXIS}
            tickLine={false}
          />
          <YAxis allowDecimals={false} tick={{ fill: INK, fontSize: 11 }} stroke={AXIS} tickLine={false} />
          <Tooltip
            {...tooltipStyle}
            labelFormatter={(date) => dayLabel(String(date))}
            formatter={(value) => [String(value), "Bookings"]}
            cursor={{ fill: "var(--accent)" }}
          />
          <Bar dataKey="count" fill={PRIMARY} radius={[4, 4, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function StatusDonut({ data }: { data: StatusSlice[] }) {
  return (
    <ChartCard title="Booking status" subtitle="Distribution across the whole pipeline">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip {...tooltipStyle} formatter={(value, name) => [String(value), String(name)]} />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 12, color: INK }}
          />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="55%"
            outerRadius="80%"
            paddingAngle={0}
            stroke="var(--card)"
            strokeWidth={2}
          >
            {data.map((slice, index) => (
              <Cell key={slice.name} fill={CATEGORY_SLOTS[index % CATEGORY_SLOTS.length]} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function CategoryRevenueChart({ data }: { data: CategoryPoint[] }) {
  const rows = data.map((entry) => ({ ...entry, usd: usd(entry.revenueUsd) }));
  return (
    <ChartCard title="Revenue by category" subtitle="Paid bookings, USD all-time">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 24 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="0" horizontal={false} />
          <XAxis
            type="number"
            tickFormatter={(v: number) => usd(v)}
            tick={{ fill: INK, fontSize: 11 }}
            stroke={AXIS}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="category"
            tickFormatter={(c: string) => CATEGORY_LABELS[c] ?? c}
            tick={{ fill: INK, fontSize: 11 }}
            stroke={AXIS}
            tickLine={false}
            width={110}
          />
          <Tooltip
            {...tooltipStyle}
            labelFormatter={(c) => CATEGORY_LABELS[String(c)] ?? String(c)}
            formatter={(value) => [usd(Number(value)), "Revenue"]}
            cursor={{ fill: "var(--accent)" }}
          />
          <Bar dataKey="revenueUsd" fill={PRIMARY} radius={[0, 4, 4, 0]} maxBarSize={22}>
            <LabelList dataKey="usd" position="right" style={{ fill: INK, fontSize: 11 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function TopProductsChart({ data }: { data: TopProduct[] }) {
  const rows = data.map((product) => ({ ...product, short: product.name.length > 28 ? `${product.name.slice(0, 27)}…` : product.name }));
  return (
    <ChartCard title="Top products" subtitle="Highest paid revenue, all-time">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 28, bottom: 0, left: 8 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="0" horizontal={false} />
          <XAxis
            type="number"
            tickFormatter={(v: number) => usd(v)}
            tick={{ fill: INK, fontSize: 11 }}
            stroke={AXIS}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="short"
            tick={{ fill: INK, fontSize: 11 }}
            stroke={AXIS}
            tickLine={false}
            width={170}
          />
          <Tooltip
            {...tooltipStyle}
            formatter={(value, _n, item) => [
              usd(Number(value)),
              String((item?.payload as TopProduct | undefined)?.name ?? "Product"),
            ]}
            cursor={{ fill: "var(--accent)" }}
          />
          <Bar dataKey="revenueUsd" fill={PRIMARY} radius={[0, 4, 4, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
