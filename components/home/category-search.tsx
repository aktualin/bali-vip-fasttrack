import type { ReactNode } from "react";

import {
  getTourCountries,
  getTourDestinations,
} from "@/lib/tour-catalog";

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
  const [countries, destinations] = await Promise.all([
    getTourCountries(),
    getTourDestinations(),
  ]);
  return (
    <CategorySearchTabs
      airportPanel={airportPanel}
      tourCountries={countries}
      tourDestinations={destinations.slice(0, 5)}
    />
  );
}
