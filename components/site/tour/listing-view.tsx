import Link from "next/link";

import {
  getTourCountries,
  getTourDestinations,
  getTourSummaries,
  type TourFilter,
} from "@/lib/tour-catalog";

import { TourListingBody } from "./tour-listing-body";

/**
 * Tondest-style tour listing: hero band with a floating search bar, country
 * and destination filter sidebar with live counts, and a card grid. The
 * ?loc= / ?country= / ?q= params are read by the page inside <Suspense>
 * (cacheComponents rule) and handed down as plain values.
 */
export async function TourListingView({
  filter,
  query,
}: {
  filter: TourFilter;
  query?: string;
}) {
  const [countries, destinations, filtered, all] = await Promise.all([
    getTourCountries(),
    getTourDestinations(filter.country),
    getTourSummaries(filter),
    getTourSummaries(),
  ]);

  return (
    <main className="bg-ivory-50 pb-16 font-sans text-navy-900">
      <section className="bg-gradient-to-r from-navy-900 to-blue-800 pb-24 pt-10 text-white">
        <div className="mx-auto max-w-[1232px] px-4 lg:px-7">
          <nav aria-label="Breadcrumb" className="text-sm text-white/70">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <span className="mx-2">›</span>
            <span className="font-semibold text-white">Tour Package</span>
          </nav>
          <h1 className="mt-6 text-center font-display text-4xl font-bold sm:text-5xl">
            Find Your Dream Tour Package
          </h1>
          <p className="mt-3 text-center text-white/80">
            Pick your destination — we will handle the itinerary.
          </p>
        </div>
      </section>

      <div className="mx-auto -mt-14 max-w-[1232px] px-4 lg:px-7">
        <TourListingBody
          countries={countries}
          destinations={destinations}
          tours={filtered}
          allTours={all}
          filter={filter}
          initialQuery={query ?? ""}
        />
      </div>
    </main>
  );
}
