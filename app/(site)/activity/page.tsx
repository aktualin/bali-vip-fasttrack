import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { listActivities, type ActivityParams } from "@/lib/activities";
import { formatUsd } from "@/lib/format";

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
      <Link href="/" className="text-sm font-medium text-blue-700">
        ← Home
      </Link>
      <h1 className="my-6 text-3xl font-semibold sm:text-4xl">Activities</h1>
      <Suspense fallback={<p role="status">Loading activities…</p>}>
        <Catalog searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const control =
  "mt-2 block h-11 w-full rounded-xl border border-ivory-300 bg-white px-3 font-normal";

async function Catalog({
  searchParams,
}: {
  searchParams: Promise<ActivityParams>;
}) {
  const { filters, categories, countries, products, total, page, hasNext } =
    await listActivities(await searchParams);
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value),
  );
  const pageLink = (n: number) => `/activity?${query.toString()}&page=${n}`;

  return (
    <>
      <form
        key={query.toString()}
        action="/activity"
        className="grid grid-cols-2 items-end gap-4 rounded-2xl bg-ivory-100 p-5 text-sm font-medium md:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]"
      >
        <label className="col-span-2 md:col-span-1">
          Search
          <input
            className={control}
            name="q"
            type="search"
            placeholder="Activity, city or country"
            defaultValue={filters.q}
          />
        </label>
        <label>
          Category
          <select
            className={control}
            name="category"
            defaultValue={filters.category}
          >
            <option value="">All categories</option>
            {categories.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Country
          <select
            className={control}
            name="country"
            defaultValue={filters.country}
          >
            <option value="">All countries</option>
            {countries.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Max USD / adult
          <input
            className={control}
            type="number"
            name="max"
            min="0"
            max="99999999.99"
            step="0.01"
            defaultValue={filters.max}
            placeholder="No limit"
          />
        </label>
        <label>
          Sort by
          <select className={control} name="sort" defaultValue={filters.sort}>
            <option value="">Featured</option>
            <option value="asc">Lowest price</option>
            <option value="desc">Highest price</option>
            <option value="name">Name A–Z</option>
          </select>
        </label>
        <button className="col-span-2 h-11 rounded-xl bg-blue-600 px-6 font-semibold text-white hover:bg-blue-700 md:col-span-1">
          Search
        </button>
      </form>
      <div className="my-6 flex justify-between text-sm font-semibold">
        <p>
          {total} {total === 1 ? "activity" : "activities"}
        </p>
        {query.size > 0 && (
          <Link href="/activity" className="text-blue-700">
            Clear filters
          </Link>
        )}
      </div>
      {!total && (
        <p className="rounded-2xl border border-ivory-200 p-10 text-center text-navy-600">
          {countries.length || categories.length || query.size
            ? "No matching activities. Try another destination or clear your filters."
            : "There are no activities listed yet. Please check back later."}
        </p>
      )}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => {
          const image = product.images[0];
          const price = Number(product.priceAdultUsd);
          return (
            <Link
              key={product.slug}
              href={`/activity/${encodeURIComponent(product.slug)}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-ivory-200 shadow-sm transition hover:shadow-lg"
            >
              {image && (
                <Image
                  src={image.url}
                  alt={image.alt ?? ""}
                  width={600}
                  height={360}
                  unoptimized
                  className="aspect-[5/3] w-full object-cover"
                />
              )}
              <div className="flex flex-1 flex-col gap-3 p-5">
                <p className="text-xs font-semibold text-blue-700">
                  {[product.badge, product.locationLabel, product.country]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <h2 className="text-xl font-semibold group-hover:text-blue-700">
                  {product.name}
                </h2>
                <p className="mb-2 line-clamp-3 text-sm leading-6 text-navy-600">
                  {product.shortDescription}
                </p>
                <div className="mt-auto flex justify-between border-t border-ivory-200 pt-4 text-sm font-semibold">
                  <span>
                    {price > 0
                      ? `USD ${formatUsd(price)} / adult`
                      : "Price unavailable"}
                  </span>
                  <span className="text-blue-700">Details →</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      {(page > 1 || hasNext) && (
        <nav
          aria-label="Activity pages"
          className="mt-8 flex justify-center gap-6 font-semibold text-blue-700"
        >
          {page > 1 && <Link href={pageLink(page - 1)}>← Previous</Link>}
          <span className="text-navy-600">Page {page}</span>
          {hasNext && <Link href={pageLink(page + 1)}>More activities →</Link>}
        </nav>
      )}
    </>
  );
}
