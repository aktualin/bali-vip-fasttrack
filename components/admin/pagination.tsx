import Link from "next/link";

import {
  getPageCount,
  getRange,
  pageHref,
  pageItems,
  type SearchParamValue,
} from "@/lib/pagination";

/**
 * Link-based pagination for admin tables (Server Component — no JS needed
 * to navigate). Preserves the caller's query params (e.g. `status`) on every
 * page link and omits `page` for page 1.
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

const linkClass =
  "flex h-8 min-w-8 items-center justify-center rounded-lg border border-zinc-200 px-2 text-xs font-medium text-zinc-600 transition hover:border-sky-600 hover:text-sky-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-sky-500 dark:hover:text-sky-400";
const activeClass =
  "flex h-8 min-w-8 items-center justify-center rounded-lg border border-sky-600 bg-sky-600 px-2 text-xs font-semibold text-white";
const disabledClass =
  "flex h-8 min-w-8 cursor-not-allowed items-center justify-center rounded-lg border border-zinc-200 px-2 text-xs font-medium text-zinc-300 dark:border-zinc-800 dark:text-zinc-600";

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
  const current = Math.min(Math.max(1, page), pages);
  const { from, to } = getRange(current, perPage, total);
  const hrefFor = (target: number) => pageHref(pathname, query, target);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Showing{" "}
        <span className="font-semibold text-zinc-700 dark:text-zinc-300">
          {from}–{to}
        </span>{" "}
        of{" "}
        <span className="font-semibold text-zinc-700 dark:text-zinc-300">
          {total}
        </span>{" "}
        {unitLabel}
      </p>

      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1">
          {current > 1 ? (
            <Link
              href={hrefFor(current - 1)}
              aria-label="Previous page"
              className={linkClass}
            >
              ‹
            </Link>
          ) : (
            <span aria-hidden className={disabledClass}>
              ‹
            </span>
          )}

          {pageItems(current, pages).map((item, index) =>
            item === "…" ? (
              <span
                key={`gap-${index}`}
                className="px-1 text-xs text-zinc-400"
                aria-hidden
              >
                …
              </span>
            ) : item === current ? (
              <span key={item} aria-current="page" className={activeClass}>
                {item}
              </span>
            ) : (
              <Link
                key={item}
                href={hrefFor(item)}
                aria-label={`Page ${item}`}
                className={linkClass}
              >
                {item}
              </Link>
            ),
          )}

          {current < pages ? (
            <Link
              href={hrefFor(current + 1)}
              aria-label="Next page"
              className={linkClass}
            >
              ›
            </Link>
          ) : (
            <span aria-hidden className={disabledClass}>
              ›
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
