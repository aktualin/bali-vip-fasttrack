import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeftIcon, SearchIcon } from "lucide-react";

import { ActivityDirectory } from "@/components/site/activity-directory";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/searchable-select";
import { listActivities, type ActivityParams } from "@/lib/activities";

export const metadata = {
  title: "Activities",
  description: "Explore activities by destination, category and price.",
};

export default function Activities({
  searchParams,
}: {
  searchParams: Promise<ActivityParams>;
}) {
  return (
    <main className="mx-auto max-w-[1232px] px-4 py-10 lg:px-7">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeftIcon className="size-4" />
        Home
      </Link>
      <h1 className="mt-3 mb-6 text-3xl font-semibold tracking-tight sm:text-4xl">
        Activities
      </h1>
      <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Loading activities…</p>}>
        <Catalog searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Catalog({
  searchParams,
}: {
  searchParams: Promise<ActivityParams>;
}) {
  const { filters, categories, countries, products, total, page } =
    await listActivities(await searchParams);
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value),
  );

  return (
    <>
      {/* Native GET form: input/select NAMES (q, category, country, max,
          sort) are the server filter contract — keep them identical. */}
      <form
        key={query.toString()}
        action="/activity"
        className="grid grid-cols-2 items-end gap-4 rounded-xl border bg-muted/40 p-5 text-sm font-medium md:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]"
      >
        <label className="col-span-2 grid gap-1.5 md:col-span-1">
          Search
          <Input
            className="h-9"
            name="q"
            type="search"
            placeholder="Activity, city or country"
            defaultValue={filters.q}
          />
        </label>
        <div className="grid gap-1.5">
          <span>Category</span>
          <SearchableSelect
            className="w-full"
            triggerClassName="h-9"
            name="category"
            defaultValue={filters.category}
            options={[
              { value: "", label: "All categories" },
              ...categories.map((value) => ({ value, label: value })),
            ]}
            searchPlaceholder="Search category…"
            ariaLabel="Category"
          />
        </div>
        <div className="grid gap-1.5">
          <span>Country</span>
          <SearchableSelect
            className="w-full"
            triggerClassName="h-9"
            name="country"
            defaultValue={filters.country}
            options={[
              { value: "", label: "All countries" },
              ...countries.map((value) => ({ value, label: value })),
            ]}
            searchPlaceholder="Search country…"
            ariaLabel="Country"
          />
        </div>
        <label className="grid gap-1.5">
          Max USD / adult
          <Input
            className="h-9"
            type="number"
            name="max"
            min="0"
            max="99999999.99"
            step="0.01"
            defaultValue={filters.max}
            placeholder="No limit"
          />
        </label>
        <div className="grid gap-1.5">
          <span>Sort by</span>
          <SearchableSelect
            className="w-full"
            triggerClassName="h-9"
            name="sort"
            ariaLabel="Sort by"
            defaultValue={filters.sort}
            options={[
              { value: "", label: "Featured" },
              { value: "asc", label: "Lowest price" },
              { value: "desc", label: "Highest price" },
              { value: "name", label: "Name A–Z" },
            ]}
          />
        </div>
        <Button
          type="submit"
          className="col-span-2 h-9 gap-2 md:col-span-1"
        >
          <SearchIcon />
          Search
        </Button>
      </form>
      <div className="my-6 flex justify-between text-sm font-semibold">
        <p className="text-muted-foreground">
          <span className="text-foreground">{total}</span>{" "}
          {total === 1 ? "activity" : "activities"}
        </p>
        {query.size > 0 && (
          <Link href="/activity" className="text-foreground underline underline-offset-4">
            Clear filters
          </Link>
        )}
      </div>
      {!total && (
        <Empty className="border py-10">
          <EmptyMedia variant="icon">
            <SearchIcon />
          </EmptyMedia>
          <EmptyTitle>
            {countries.length || categories.length || query.size
              ? "No matching activities"
              : "No activities listed yet"}
          </EmptyTitle>
          <EmptyDescription>
            {countries.length || categories.length || query.size
              ? "Try another destination or clear your filters."
              : "Please check back later."}
          </EmptyDescription>
        </Empty>
      )}
      {/* Scroll-down pagination: the whole filtered list goes to the client
          directory; `page` only seeds how many chunks the SSR HTML contains.
          The key re-mounts the grid on every filter/page navigation so the
          scroll depth re-seeds to the first chunk of the new result set. */}
      <ActivityDirectory
        key={`${query.toString()}|${page}`}
        rows={products}
        total={total}
        initialPage={page}
      />
    </>
  );
}
