import { SiteHeader } from "@/components/site/header";
import { TravelHero } from "@/components/home/travel-hero";
import { PopularServices } from "@/components/home/popular-services";
import { SiteFooter } from "@/components/site/footer";
import { MobileBottomBar } from "@/components/site/mobile-bottom-bar";

export default function HomePage() {
  return (
    <div className="bg-ivory-50 pb-16 font-sans text-navy-900 sm:pb-0">
      <SiteHeader />
      <TravelHero />
      <main className="mx-auto max-w-[1232px] px-4 lg:px-7">
        <PopularServices />
      </main>
      <SiteFooter />
      <MobileBottomBar />
    </div>
  );
}
