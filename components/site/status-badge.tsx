import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { humanizeEnum } from "@/lib/format";

/* Image-1 style soft status chips on the shadcn Badge base. */
const BOOKING_STYLES: Record<string, string> = {
  PENDING: "bg-blue-100 text-blue-700",
  PAYMENT_PAID: "bg-sky-100 text-sky-700",
  CONFIRMED: "bg-emerald-100 text-emerald-700",
  COMPLETED: "bg-zinc-100 text-zinc-600",
  CANCELLED: "bg-red-100 text-red-700",
};

const PAYMENT_STYLES: Record<string, string> = {
  PENDING: "bg-blue-100 text-blue-700",
  PAID: "bg-emerald-100 text-emerald-700",
  FAILED: "bg-red-100 text-red-700",
  EXPIRED: "bg-zinc-100 text-zinc-600",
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
    <Badge
      className={cn(
        "rounded-md border-transparent text-[11px] uppercase tracking-wide shadow-none",
        styles,
      )}
    >
      {humanizeEnum(value)}
    </Badge>
  );
}
