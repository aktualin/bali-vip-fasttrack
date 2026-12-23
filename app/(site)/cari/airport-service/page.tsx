import type { Metadata } from "next";
import { Suspense } from "react";

import { ProductCard } from "@/components/site/product-card";
import { SearchPanel } from "@/components/site/search-panel";
import { getAirports, getProductsByAirportCode } from "@/lib/catalog";
import { formatDateTime } from "@/lib/format";
import { toProductCardDTO } from "@/lib/product-dto";

export const metadata: Metadata = {
  title: "Find Airport Services",
  description:
    "Fast track, meet & greet, lounge and airport VIP services — search by airport and date.",
};

function str(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function int(value: string | string[] | undefined, fallback: number): number {
  const parsed = Number.parseInt(str(value), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export default function SearchPage(
  props: PageProps<"/cari/airport-service">,
) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav className="text-xs text-zinc-400" aria-label="Breadcrumb">
        Home <span className="px-1">/</span> Airport Service
      </nav>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950">
        Find Airport Services
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        Fast Track, Meet &amp; Greet, Lounge &amp; airport VIP assistance.
      </p>

      {/* searchParams are request data → read behind a Suspense boundary */}
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const airportCode = str(params.airport).toUpperCase();
  const dateParam = str(params.date);
  const adults = int(params.adults, 1);
  const children = int(params.children, 0);
  const infants = int(params.infants, 0);

  const [airports, products] = await Promise.all([
    getAirports(),
    getProductsByAirportCode(airportCode || undefined),
  ]);
  const cards = products.map(toProductCardDTO);

  // Carry the search context through to product pages (booking prefill).
  const carry = new URLSearchParams();
  if (dateParam) carry.set("date", dateParam);
  carry.set("adults", String(Math.max(1, adults)));
  carry.set("children", String(children));
  carry.set("infants", String(infants));

  const serviceDate = dateParam ? new Date(dateParam) : null;
  const hasValidDate = serviceDate !== null && !Number.isNaN(serviceDate.getTime());

  return (
    <div className="mt-6 space-y-8">
      <SearchPanel
        airports={airports}
        defaults={{
          airport: airportCode,
          date: dateParam,
          adults,
          children,
          infants,
        }}
      />

      <div>
        <p className="text-sm text-zinc-500">
          {cards.length} service{cards.length === 1 ? "" : "s"} available
          {airportCode ? (
            <>
              {" "}
              at <span className="font-semibold text-zinc-900">{airportCode}</span>
            </>
          ) : null}
          {hasValidDate ? (
            <>
              {" "}
              for{" "}
              <span className="font-semibold text-zinc-900">
                {formatDateTime(serviceDate)}
              </span>
            </>
          ) : null}
        </p>

        {cards.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 py-12 text-center text-sm text-zinc-500">
            No services found for this airport yet. Try another airport or{" "}
            <span className="font-medium text-zinc-700">contact us</span> for
            custom assistance.
          </p>
        ) : (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((product) => (
              <ProductCard
                key={product.slug}
                product={product}
                href={`/airport/${product.slug}?${carry.toString()}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <div className="mt-6 animate-pulse space-y-8">
      <div className="h-24 rounded-2xl bg-zinc-100" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-80 rounded-xl bg-zinc-100" />
        ))}
      </div>
    </div>
  );
}
