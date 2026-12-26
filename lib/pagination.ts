/**
 * Shared pagination helpers — pure functions, safe to import from Server and
 * Client Components.
 *
 * Project-wide conventions (coordinated across agent branches):
 * - The URL parameter is always `page`, 1-based; page 1 omits the param so
 *   canonical URLs stay clean.
 * - Default page size is 12 items everywhere (matches the Activities
 *   catalog's "12 per page" navigation).
 *
 * Server-rendered ADMIN lists paginate with numbered links:
 * `components/admin/pagination.tsx` (AdminPagination) + `pageHref()`.
 *
 * USER-facing (public) catalogs never show numbered controls — they
 * paginate by scrolling: `components/site/infinite-scroll.tsx` appends one
 * PER_PAGE chunk at a time via IntersectionObserver. Owners keep filter
 * state client-side, seed the initial chunk count from `?page=` (deep
 * links), and mirror progress back into the URL with
 * `window.history.replaceState` in handlers (never during render).
 */

/** Public catalog page size (user-facing listings — infinite scroll + facets). */
export const PER_PAGE = 12;

/**
 * Admin table page size. Kept SEPARATE from PER_PAGE so tightening the admin
 * grids (max 5 rows/table per the panel spec) never shrinks the public
 * catalog contract (activities/cars/infinite-scroll all rely on PER_PAGE=12).
 */
export const ADMIN_PER_PAGE = 5;

/** Rows-per-page choices for the admin table size selector (5 is the default). */
export const ADMIN_PAGE_SIZES: readonly number[] = [5, 10, 20, 30, 50, 100];

export type SearchParamValue = string | string[] | undefined;

/** First value of a search param as a trimmed string; empty/absent → undefined. */
export function parseParam(value: SearchParamValue): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

/** Parse a `?perPage=` search param; only ADMIN_PAGE_SIZES are accepted, else default. */
export function parsePerPage(value: SearchParamValue): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number.parseInt(raw ?? "", 10);
  return ADMIN_PAGE_SIZES.includes(parsed) ? parsed : ADMIN_PER_PAGE;
}

/** Parse a `?page=` search param into a 1-based page number; invalid → 1. */
export function parsePage(value: SearchParamValue): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number.parseInt(raw ?? "", 10);
  return Number.isInteger(parsed) && parsed > 1 ? parsed : 1;
}

/** Number of pages needed for `total` items; always at least 1. */
export function getPageCount(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(total / perPage));
}

/** Clamp a requested page into 1..last-page for the given total/size. */
export function clampPage(page: number, total: number, perPage: number): number {
  return Math.min(Math.max(1, page), getPageCount(total, perPage));
}

/** Prisma `skip`/`take` for a 1-based page. */
export function pageToSkipTake(page: number, perPage: number) {
  const safe = Math.max(1, page);
  return { skip: (safe - 1) * perPage, take: perPage };
}

/** 1-based `from`–`to` display range for "Showing X–Y of Z"; 0–0 if empty. */
export function getRange(page: number, perPage: number, total: number) {
  if (total <= 0) return { from: 0, to: 0 };
  const safe = Math.max(1, page);
  return { from: (safe - 1) * perPage + 1, to: Math.min(safe * perPage, total) };
}

/**
 * Windowed page numbers with "…" gaps: [1, "…", 4, 5, 6, "…", 20].
 * Returns plain 1..pages when the range is short.
 */
export function pageItems(
  current: number,
  pages: number,
  radius = 1,
): (number | "…")[] {
  if (pages <= 7) {
    return Array.from({ length: pages }, (_, index) => index + 1);
  }
  const shown = new Set<number>([1, pages, current]);
  for (let delta = 1; delta <= radius; delta += 1) {
    if (current - delta > 1) shown.add(current - delta);
    if (current + delta < pages) shown.add(current + delta);
  }
  const sorted = Array.from(shown).sort((a, b) => a - b);
  const items: (number | "…")[] = [];
  for (const page of sorted) {
    const previous = items[items.length - 1];
    if (typeof previous === "number" && page - previous > 1) items.push("…");
    items.push(page);
  }
  return items;
}

/**
 * Query bag for admin table links (tabs, pagination, filter islands): keeps
 * `extra` params and only writes `perPage` when it differs from the default,
 * so canonical URLs stay clean. Falsy extras are dropped by pageHref anyway.
 */
export function adminTableQuery(
  perPage: number,
  extra: Record<string, SearchParamValue> = {},
): Record<string, SearchParamValue> {
  return {
    ...extra,
    perPage: perPage === ADMIN_PER_PAGE ? undefined : String(perPage),
  };
}

/**
 * Build an href that preserves the current query (e.g. status filters) and
 * sets `page`; page 1 drops the param. The incoming `page` key in `query`
 * is always ignored in favor of the explicit argument.
 */
export function pageHref(
  pathname: string,
  query: Record<string, SearchParamValue> = {},
  page = 1,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (key === "page") continue;
    const raw = Array.isArray(value) ? value[0] : value;
    if (raw) params.set(key, raw);
  }
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
