import { TravelHero } from "@/components/home/travel-hero";
import { PopularServices } from "@/components/home/popular-services";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { MobileBottomBar } from "@/components/site/mobile-bottom-bar";
import type { AirportOption } from "@/components/site/search-panel";
import { getAirportServiceProducts } from "@/lib/catalog";
import { getCarAreas } from "@/lib/cars";

export default async function HomePage() {
  const [products, carAreas] = await Promise.all([
    getAirportServiceProducts(),
    getCarAreas(),
  ]);
  // Airports offered in the hero search, grouped by country in the picker:
  // one entry per airport that has at least one listed service.
  const airports: AirportOption[] = Array.from(
    new Map(
      products
        .filter((product) => product.airport)
        .map((product) => [
          product.airport!.code,
          {
            code: product.airport!.code,
            name: product.airport!.name,
            city: product.airport!.city,
            country: product.country,
          } satisfies AirportOption,
        ]),
    ).values(),
  ).sort(
    (a, b) =>
      a.country.localeCompare(b.country) || a.code.localeCompare(b.code),
  );

  return (
    <div className="bg-ivory-50 pb-16 font-sans text-navy-900 sm:pb-0">
      <SiteHeader />
      <TravelHero airports={airports} carAreas={carAreas} />
      <main className="mx-auto max-w-[1232px] px-4 lg:px-7">
        <PopularServices />
      </main>
      <SiteFooter />
      <MobileBottomBar />
    </div>
  );
}
