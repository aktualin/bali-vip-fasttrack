"use client";

import { useEffect, useRef } from "react";

import { Spinner } from "@/components/ui/spinner";
import { PER_PAGE } from "@/lib/pagination";

/**
 * Scroll-down pagination for public (user-facing) catalogs — the product
 * decision is that user pages never show numbered controls: the owner
 * component renders the first chunk of rows and this sentinel appends the
 * next chunk automatically as the visitor scrolls near the bottom.
 *
 * Contract for catalog owners (ServiceDirectory, and any future Tour
 * Package / Car Rental / Activity listings):
 * - Keep the full filtered list client-side; render `list.slice(0, shown)`.
 * - `shown` starts at PER_PAGE (or `?page=` × PER_PAGE for deep links),
 * - `onLoadMore` appends one PER_PAGE chunk, bounded by the list length,
 *   and mirrors progress into the URL (`window.history.replaceState` in the
 *   handler — never during render) so deep links keep working,
 * - reset `shown` to the first chunk inside filter/sort/search handlers.
 *
 * The observer re-arms on every `shownCount` change so a sentinel that is
 * still in view after an append (short lists, tall viewports) fires again
 * instead of stalling.
 */
export interface InfiniteScrollProps {
  /** True while more rows remain to append. */
  hasMore: boolean;
  /** Rows currently rendered — re-arms the observer after each append. */
  shownCount: number;
  /** Append the next chunk; the owner bounds it by the total. */
  onLoadMore: () => void;
  /** Total matching rows, for the end-of-list line. */
  total: number;
  /** Plural noun used in the status lines; default "services". */
  unitLabel?: string;
}

export function InfiniteScroll({
  hasMore,
  shownCount,
  onLoadMore,
  total,
  unitLabel = "services",
}: InfiniteScrollProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  // Latest callback without re-subscribing the observer on every render.
  const loadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    loadMoreRef.current = onLoadMore;
  });

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMoreRef.current();
        }
      },
      // Start loading before the sentinel actually enters the viewport so
      // the append feels continuous while scrolling.
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, shownCount]);

  if (!hasMore && total <= PER_PAGE) return null;

  return (
    <div className="mt-8 flex flex-col items-center gap-2 py-2">
      {hasMore && (
        <>
          <div ref={sentinelRef} aria-hidden className="h-px w-full" />
          <p
            role="status"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Spinner />
            Loading more {unitLabel}…
          </p>
        </>
      )}
      {!hasMore && (
        <p className="text-sm text-muted-foreground">
          You’ve seen all {total} {unitLabel}.
        </p>
      )}
    </div>
  );
}
