"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

import { cn } from "@/lib/utils";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ADMIN_PAGE_SIZES,
  ADMIN_PER_PAGE,
  pageHref,
  type SearchParamValue,
} from "@/lib/pagination";

/**
 * URL-driven controls shared by every admin table (live search + rows per
 * page). These are client islands, but they NEVER read searchParams/cookies —
 * the server passes the current values as props (cacheComponents rule); the
 * only browser-facing work is router.push to a link the server also renders.
 * Search stays server-side (Prisma `contains` behind `?q=`) because rows are
 * paginated server-side; a client-only filter could never see other pages.
 */

const DEBOUNCE_MS = 300;
const MAX_QUERY_LENGTH = 80;

type QueryBag = Record<string, SearchParamValue>;

/**
 * Live search box: typing pushes `?q=` after a ~300 ms debounce (Enter pushes
 * immediately; the X clears). Every push resets to page 1 and preserves the
 * caller's other params (status tabs, filters, perPage).
 */
export function TableSearch({
  pathname,
  query,
  value = "",
  placeholder = "Search…",
  className,
  label = "Search",
}: {
  pathname: string;
  query: QueryBag;
  value?: string;
  placeholder?: string;
  className?: string;
  label?: string;
}) {
  const router = useRouter();
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Never let a pending debounce fire a navigation after the table unmounts.
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const push = (next: string) => {
    if (timer.current) clearTimeout(timer.current);
    router.push(
      pageHref(pathname, { ...query, q: next.trim() || undefined }, 1),
    );
  };

  const onChange = (next: string) => {
    setText(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => push(next), DEBOUNCE_MS);
  };

  return (
    <form
      role="search"
      aria-label={label}
      className={cn("w-full max-w-xs", className)}
      onSubmit={(event) => {
        event.preventDefault();
        push(text);
      }}
    >
      <InputGroup>
        <InputGroupAddon>
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          value={text}
          onChange={(event) => onChange(event.target.value)}
          maxLength={MAX_QUERY_LENGTH}
          placeholder={placeholder}
          aria-label={label}
        />
        {text !== "" && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label="Clear search"
              onClick={() => {
                setText("");
                push("");
              }}
            >
              <X aria-hidden="true" />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
    </form>
  );
}

/** Select pushing `?<name>=` into the current table URL (page resets to 1). */
export function FilterSelect({
  pathname,
  query,
  name,
  value,
  options,
  ariaLabel,
  className,
}: {
  pathname: string;
  query: QueryBag;
  name: string;
  value: string;
  options: { value: string; label: string }[];
  ariaLabel: string;
  className?: string;
}) {
  const router = useRouter();
  // Radix forbids empty-string SelectItem values — map the "off" option to a sentinel.
  const ALL = "__all__";
  return (
    <Select
      value={value || ALL}
      onValueChange={(next) =>
        router.push(
          pageHref(
            pathname,
            { ...query, [name]: next === ALL ? undefined : next },
            1,
          ),
        )
      }
    >
      <SelectTrigger
        size="sm"
        aria-label={ariaLabel}
        className={cn("w-auto min-w-28", className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value || ALL} value={option.value || ALL}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** "Rows per page" selector (5/10/20/30/50/100; default ADMIN_PER_PAGE). */
export function PageSizeSelect({
  pathname,
  query,
  perPage,
}: {
  pathname: string;
  query: QueryBag;
  perPage: number;
}) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>Rows per page</span>
      <FilterSelect
        pathname={pathname}
        query={query}
        name="perPage"
        value={String(perPage)}
        ariaLabel="Rows per page"
        options={ADMIN_PAGE_SIZES.map((size) => ({
          value: String(size),
          label: String(size),
        }))}
        className={cn(perPage === ADMIN_PER_PAGE ? "" : "font-medium text-foreground")}
      />
    </div>
  );
}
