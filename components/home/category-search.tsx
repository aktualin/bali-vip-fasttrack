import type { ReactNode } from "react";

import {
  getTourCountries,
  getTourDestinations,
} from "@/lib/tour-catalog";
import { getCarAreas } from "@/lib/cars";

import { CarSearchBar } from "@/components/site/car-rental/car-search-bar";

import { CategorySearchTabs } from "./category-search-tabs";

/**
 * Tondest-style category search widget for the home hero: one tab per
 * marketplace category. The Tour Package tab shows the country / popular
 * destination dropdown (with live package counts) that deep-links into
 * /tour-package?loc=… / ?country=…. Cached reads keep this prerender-safe.
 */
export async function CategorySearch({
  airportPanel,
}: {
  airportPanel: ReactNode;
}) {
  const [countries, destinations, carAreas] = await Promise.all([
    getTourCountries(),
    getTourDestinations(),
    getCarAreas(),
  ]);
  return (
    <CategorySearchTabs
      airportPanel={airportPanel}
      carPanel={
        <div className="mx-auto max-w-3xl rounded-2xl bg-white p-4 shadow-lg">
          <CarSearchBar areas={carAreas} />
        </div>
      }
      tourCountries={countries}
      tourDestinations={destinations.slice(0, 5)}
    />
  );
}
