import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { StatusBadge } from "@/components/site/status-badge";

/**
 * Checkout breadcrumb shared by /booking/[code] and /booking/[code]/payments:
 * Home › category › product › Booking, with the code + status on the right.
 */
export function CheckoutBreadcrumb({
  directory,
  label,
  productPath,
  productName,
  code,
  status,
}: {
  directory: string;
  label: string;
  productPath: string;
  productName: string;
  code: string;
  status: string;
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-6 flex flex-wrap items-center gap-1 text-[13px] text-muted-foreground"
    >
      <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
        Home
      </Link>
      <ChevronRight aria-hidden className="size-3.5 opacity-60" />
      <Link
        href={directory}
        className="underline-offset-4 hover:text-foreground hover:underline"
      >
        {label}
      </Link>
      <ChevronRight aria-hidden className="size-3.5 opacity-60" />
      <Link
        href={productPath}
        className="max-w-[280px] truncate underline-offset-4 hover:text-foreground hover:underline"
      >
        {productName}
      </Link>
      <ChevronRight aria-hidden className="size-3.5 opacity-60" />
      <strong className="font-medium text-foreground">Booking</strong>
      <span className="ml-auto flex items-center gap-2">
        <span className="font-mono font-semibold text-foreground">{code}</span>{" "}
        <StatusBadge value={status} />
      </span>
    </nav>
  );
}
