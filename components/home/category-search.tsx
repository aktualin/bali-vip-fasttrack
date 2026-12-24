import type { ReactNode } from "react";

import {
  getTourCountries,
  getTourDestinations,
} from "@/lib/tour-catalog";
import { getCarCities } from "@/lib/cars";

import { CarRentalSearch } from "./car-rental-search";

import { CategorySearchTabs } from "./category-search-tabs";

/**
 * Tondest-style category search widget for the home hero: one tab per
 * marketplace category. The Tour Package tab shows the country / popular
 * destination dropdown (with live package counts) that deep-links into
 * /tour-package?loc=… / ?country=…; the Car Rental tab shows the city /
 * driver / date-range search with "Top destinations" tiles. Cached reads
 * keep this prerender-safe.
 */
export async function CategorySearch({
  airportPanel,
}: {
  airportPanel: ReactNode;
}) {
  const [countries, destinations, carCities] = await Promise.all([
    getTourCountries(),
    getTourDestinations(),
    getCarCities(),
  ]);
  return (
    <CategorySearchTabs
      airportPanel={airportPanel}
      carPanel={
        <div className="mx-auto max-w-4xl rounded-2xl bg-white p-4 shadow-lg sm:p-6">
          <CarRentalSearch destinations={carCities} />
        </div>
      }
      tourCountries={countries}
      tourDestinations={destinations.slice(0, 5)}
    />
  );
}
