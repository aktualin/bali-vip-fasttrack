import { TravelHero } from "@/components/home/travel-hero";
import { PopularServices } from "@/components/home/popular-services";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { MobileBottomBar } from "@/components/site/mobile-bottom-bar";
import type { AirportOption } from "@/components/site/search-panel";
import { getAirportServiceProducts } from "@/lib/catalog";

export default async function HomePage() {
  const products = await getAirportServiceProducts();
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

  // First uploaded photo per product, keyed by slug: the home rail shows the
  // admin's own product image and falls back to a service icon without one.
  const serviceImages: Record<string, string | null> = {};
  for (const product of products) {
    serviceImages[product.slug] = product.images[0]?.url ?? null;
  }

  return (
    <div className="bg-background pb-[calc(4.5rem+env(safe-area-inset-bottom))] font-sans text-foreground sm:pb-0">
      <SiteHeader />
      <TravelHero airports={airports} />
      <main className="mx-auto max-w-[1232px] px-4 lg:px-7">
        <PopularServices
          images={serviceImages}
          prices={Object.fromEntries(
            products.map((p) => [p.slug, p.priceAdultUsd]),
          )}
        />
      </main>
      <SiteFooter />
      <MobileBottomBar />
    </div>
  );
}
