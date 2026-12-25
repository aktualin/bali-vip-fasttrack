import Link from "next/link";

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
      className="mb-6 flex flex-wrap items-center gap-1 text-[13px] text-slate-500"
    >
      <Link href="/">Home</Link> ›<Link href={directory}>{label}</Link> ›
      <Link href={productPath}>{productName}</Link> ›<strong>Booking</strong>
      <span className="ml-auto flex items-center gap-2">
        {code} <StatusBadge value={status} />
      </span>
    </nav>
  );
}
