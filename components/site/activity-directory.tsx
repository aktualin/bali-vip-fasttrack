"use client";

import { useState } from "react";
import { Ticket } from "lucide-react";

import { ProductCard } from "@/components/site/product-card";
import { InfiniteScroll } from "@/components/site/infinite-scroll";
import { PER_PAGE } from "@/lib/pagination";

/**
 * Plain, serializable shape of one activity card row. Mapped server-side in
 * `lib/activities.ts` — Prisma Decimals are class instances and must never
 * cross the RSC boundary (pattern: `lib/product-dto.ts`).
 */
export interface ActivityCardDTO {
  name: string;
  slug: string;
  badge: string | null;
  country: string;
  locationLabel: string;
  shortDescription: string;
  priceAdultUsd: number;
  image: { url: string; alt: string | null } | null;
}

/**
 * Activities catalog grid with the owner-decided scroll-down pagination:
 * the server passes the WHOLE filtered list, this component renders
 * `rows.slice(0, shown)` and `InfiniteScroll` appends one PER_PAGE chunk as
 * the visitor scrolls. A `?page=N` deep link seeds N chunks, so the SSR HTML
 * already contains N × PER_PAGE cards without any JS.
 *
 * Cards reuse the house `ProductCard` idiom; the activity row maps onto its
 * DTO (no airport on activities, price per adult shown as "starting from").
 *
 * The URL mirror (`?page=` = chunks revealed) happens ONLY inside the
 * load-more handler via `window.history.replaceState` — never during render,
 * never in an effect (setState-in-effect is banned by lint).
 *
 * Filters are a server-side GET form: the page component re-`key`s this
 * component on every filter/page navigation, so a fresh result set always
 * re-seeds `shown` to its first chunk.
 */
export function ActivityDirectory({
  rows,
  total,
  initialPage,
}: {
  rows: ActivityCardDTO[];
  total: number;
  initialPage: number;
}) {
  // Seed the scroll depth: deep links start at chunk `initialPage`, clamped
  // to the list so an out-of-range `?page=` simply shows everything.
  const [shown, setShown] = useState(() =>
    Math.min(Math.max(1, initialPage) * PER_PAGE, rows.length),
  );

  const shownCount = Math.min(shown, rows.length);
  const hasMore = shownCount < Math.min(total, rows.length);

  /** Mirror scroll progress into `?page=`; handler-only (window access). */
  const syncUrl = (count: number) => {
    const url = new URL(window.location.href);
    const chunk = Math.ceil(count / PER_PAGE);
    if (chunk > 1) url.searchParams.set("page", String(chunk));
    else url.searchParams.delete("page");
    window.history.replaceState(null, "", url);
  };

  /** Append the next chunk (IntersectionObserver callback). */
  const loadMore = () => {
    const next = Math.min(shown + PER_PAGE, rows.length);
    if (next <= shown) return;
    setShown(next);
    syncUrl(next);
  };

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {rows.slice(0, shownCount).map((product) => (
          <ProductCard
            key={product.slug}
            product={{
              slug: product.slug,
              name: product.name,
              badge: product.badge,
              shortDescription: product.shortDescription,
              country: product.country,
              locationLabel: product.locationLabel,
              airportCode: null,
              airportCity: null,
              priceFromUsd: product.priceAdultUsd,
              imageUrl: product.image?.url ?? null,
            }}
            href={`/activity/${encodeURIComponent(product.slug)}`}
            icon={Ticket}
          />
        ))}
      </div>
      <InfiniteScroll
        hasMore={hasMore}
        shownCount={shownCount}
        onLoadMore={loadMore}
        total={total}
        unitLabel="activities"
      />
    </>
  );
}
