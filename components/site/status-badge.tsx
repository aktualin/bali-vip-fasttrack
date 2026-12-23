import { humanizeEnum } from "@/lib/format";

const BOOKING_STYLES: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  PAYMENT_PAID: "bg-sky-100 text-sky-700",
  CONFIRMED: "bg-emerald-100 text-emerald-700",
  COMPLETED: "bg-zinc-200 text-zinc-700",
  CANCELLED: "bg-red-100 text-red-700",
};

const PAYMENT_STYLES: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  PAID: "bg-emerald-100 text-emerald-700",
  FAILED: "bg-red-100 text-red-700",
  EXPIRED: "bg-zinc-200 text-zinc-600",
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
