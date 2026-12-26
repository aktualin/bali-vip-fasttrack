import { Button } from "@/components/ui/button";
import { PageSizeSelect } from "@/components/admin/table-controls";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
} from "@/components/ui/pagination";
import {
  clampPage,
  getPageCount,
  getRange,
  pageHref,
  pageItems,
  type SearchParamValue,
} from "@/lib/pagination";

/**
 * Link-based pagination for admin tables (Server Component — no JS needed
 * to navigate) on the shadcn Pagination primitives. Preserves the caller's
 * query params (e.g. `status`) on every page link and omits `page` for page 1.
 *
 * Renders a "Showing X–Y of Z <unitLabel>" summary whenever there are rows,
 * and prev/numbered/next controls only when there is more than one page.
 * Out-of-range pages are clamped for the controls so the operator can always
 * navigate back to a valid page.
 */
export interface AdminPaginationProps {
  page: number;
  perPage: number;
  total: number;
  /** Route the links point at, e.g. "/admin/bookings". */
  pathname: string;
  /** Extra query params to preserve, e.g. { status: "PENDING" }. */
  query?: Record<string, SearchParamValue>;
  /** Plural noun for the summary line, e.g. "bookings". */
  unitLabel: string;
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4"
    >
      {dir === "left" ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}
    </svg>
  );
}

export function AdminPagination({
  page,
  perPage,
  total,
  pathname,
  query,
  unitLabel,
}: AdminPaginationProps) {
  if (total <= 0) return null;

  const pages = getPageCount(total, perPage);
  const current = clampPage(page, total, perPage);
  const { from, to } = getRange(current, perPage, total);
  const hrefFor = (target: number) => pageHref(pathname, query, target);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-xs text-muted-foreground">
          Showing{" "}
          <span className="font-semibold text-foreground">
            {from}–{to}
          </span>{" "}
          of <span className="font-semibold text-foreground">{total}</span>{" "}
          {unitLabel}
        </p>
        {/* shadcn data-table convention: rows-per-page lives in the footer. */}
        <PageSizeSelect pathname={pathname} query={query ?? {}} perPage={perPage} />
      </div>

      {pages > 1 && (
        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              {current > 1 ? (
                <PaginationLink
                  href={hrefFor(current - 1)}
                  aria-label="Previous page"
                  size="icon"
                >
                  <Chevron dir="left" />
                </PaginationLink>
              ) : (
                <Button size="icon" variant="ghost" disabled aria-hidden>
                  <Chevron dir="left" />
                </Button>
              )}
            </PaginationItem>

            {pageItems(current, pages).map((item, index) =>
              item === "…" ? (
                <PaginationItem key={`gap-${index}`}>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : item === current ? (
                <PaginationItem key={item}>
                  <PaginationLink href={hrefFor(item)} isActive>
                    {item}
                  </PaginationLink>
                </PaginationItem>
              ) : (
                <PaginationItem key={item}>
                  <PaginationLink href={hrefFor(item)} aria-label={`Page ${item}`}>
                    {item}
                  </PaginationLink>
                </PaginationItem>
              ),
            )}

            <PaginationItem>
              {current < pages ? (
                <PaginationLink
                  href={hrefFor(current + 1)}
                  aria-label="Next page"
                  size="icon"
                >
                  <Chevron dir="right" />
                </PaginationLink>
              ) : (
                <Button size="icon" variant="ghost" disabled aria-hidden>
                  <Chevron dir="right" />
                </Button>
              )}
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
}
