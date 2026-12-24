"use client";

import { getPageCount, getRange, pageItems } from "@/lib/pagination";

/**
 * Button-based pagination for client-filtered public catalogs (e.g. the
 * airport ServiceDirectory, where filter/sort state lives in the client and
 * a server round-trip per page would drop it).
 *
 * The owner component slices its own rows and calls `onPageChange` — mirror
 * the page into the URL there via `window.history.replaceState` (in the
 * handler, never during render) if shareable links are wanted.
 *
 * Renders nothing unless there is more than one page.
 */
export interface ListPaginationProps {
  page: number;
  perPage: number;
  total: number;
  onPageChange: (page: number) => void;
  /** Plural noun for the summary line; default "services". */
  unitLabel?: string;
}

const buttonClass =
  "flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-xl border border-ivory-200 bg-white px-2.5 text-sm font-medium text-navy-900/70 transition hover:border-blue-400 hover:text-blue-700";
const activeClass =
  "flex h-9 min-w-9 items-center justify-center rounded-xl border border-blue-600 bg-blue-600 px-2.5 text-sm font-semibold text-white";
const disabledClass =
  "flex h-9 min-w-9 cursor-not-allowed items-center justify-center rounded-xl border border-ivory-200 bg-white px-2.5 text-sm text-slate-300";

export function ListPagination({
  page,
  perPage,
  total,
  onPageChange,
  unitLabel = "services",
}: ListPaginationProps) {
  const pages = getPageCount(total, perPage);
  if (total <= 0 || pages <= 1) return null;

  const current = Math.min(Math.max(1, page), pages);
  const { from, to } = getRange(current, perPage, total);

  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-600">
        Showing{" "}
        <span className="font-semibold text-navy-900">
          {from}–{to}
        </span>{" "}
        of <span className="font-semibold text-navy-900">{total}</span>{" "}
        {unitLabel}
      </p>

      <nav aria-label="Pagination" className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Previous page"
          disabled={current <= 1}
          onClick={() => onPageChange(current - 1)}
          className={current > 1 ? buttonClass : disabledClass}
        >
          ‹
        </button>

        {pageItems(current, pages).map((item, index) =>
          item === "…" ? (
            <span
              key={`gap-${index}`}
              className="px-1 text-sm text-slate-400"
              aria-hidden
            >
              …
            </span>
          ) : item === current ? (
            <span key={item} aria-current="page" className={activeClass}>
              {item}
            </span>
          ) : (
            <button
              key={item}
              type="button"
              aria-label={`Page ${item}`}
              onClick={() => onPageChange(item)}
              className={buttonClass}
            >
              {item}
            </button>
          ),
        )}

        <button
          type="button"
          aria-label="Next page"
          disabled={current >= pages}
          onClick={() => onPageChange(current + 1)}
          className={current < pages ? buttonClass : disabledClass}
        >
          ›
        </button>
      </nav>
    </div>
  );
}
