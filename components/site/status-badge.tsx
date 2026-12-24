import { humanizeEnum } from "@/lib/format";

const BOOKING_STYLES: Record<string, string> = {
  PENDING: "bg-blue-100 text-blue-700",
  PAYMENT_PAID: "bg-blue-50 text-blue-700",
  CONFIRMED: "bg-emerald-100 text-emerald-700",
  COMPLETED: "bg-ivory-200 text-navy-900/60",
  CANCELLED: "bg-red-100 text-red-700",
};

const PAYMENT_STYLES: Record<string, string> = {
  PENDING: "bg-blue-100 text-blue-700",
  PAID: "bg-emerald-100 text-emerald-700",
  FAILED: "bg-red-100 text-red-700",
  EXPIRED: "bg-ivory-200 text-navy-900/60",
};

export function StatusBadge({
  value,
  kind = "booking",
}: {
  value: string;
  kind?: "booking" | "payment";
}) {
  const styles =
    (kind === "booking" ? BOOKING_STYLES : PAYMENT_STYLES)[value] ??
    "bg-zinc-100 text-zinc-600";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${styles}`}
    >
      {humanizeEnum(value)}
    </span>
  );
}
