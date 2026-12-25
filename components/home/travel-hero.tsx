import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  SearchPanel,
  type AirportOption,
} from "@/components/site/search-panel";
import { getCarCities } from "@/lib/cars";
import { sharedMediaUrl } from "@/lib/media-url";
import { getTourCountries, getTourDestinations } from "@/lib/tour-catalog";
import { ServiceIcon } from "./service-icon";
import styles from "./travel-hero.module.css";

const categories = [
  { icon: "plane", name: "Fast Track", query: "Fast Track" },
  { icon: "greet", name: "Meet & Greet", query: "Meet & Greet" },
  { icon: "lounge", name: "Lounge", query: "Lounge" },
] as const;

export async function TravelHero({ airports }: { airports: AirportOption[] }) {
  // Cached reads ("use cache" in lib/tour-catalog + lib/cars), prerender-safe.
  // The SearchPanel pill rail is the single category tab bar: it owns every
  // panel, including the car-rental city search and the tour destination
  // search fed by these counts.
  const [carCities, tourCountries, tourDestinations] = await Promise.all([
    getCarCities(),
    getTourCountries(),
    getTourDestinations(),
  ]);
  return (
    <section className={styles.hero}>
      <div className={styles.photo} aria-hidden>
        <Image
          src={sharedMediaUrl("home/bali.webp")}
          alt=""
          fill
          priority
          unoptimized
          sizes="100vw"
          className="object-cover"
        />
      </div>
      <div className={styles.overlay} aria-hidden />
      <div className={styles.center}>
        <h1>
          Bali <strong>airport services</strong>
        </h1>
        <p className={styles.subtitle}>
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            strokeWidth="1.8"
            aria-hidden
          >
            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
            <circle cx="12" cy="10" r="2.75" />
          </svg>
          Ngurah Rai International Airport (DPS)
        </p>
        <div className={styles.finder}>
          <SearchPanel
            airports={airports}
            carDestinations={carCities}
            tourCountries={tourCountries}
            tourDestinations={tourDestinations.slice(0, 5)}
          />
        </div>
        <nav className={styles.categories} aria-label="Travel services">
          {categories.map((category) => (
            <Button
              key={category.icon}
              asChild
              variant="ghost"
              className="h-auto hover:bg-white/15 hover:text-white"
            >
              <Link
                href={
                  "/cari/airport-service?q=" +
                  encodeURIComponent(category.query)
                }
              >
                <span className={styles.icon}>
                  <ServiceIcon icon={category.icon} />
                </span>
                {category.name}
              </Link>
            </Button>
          ))}
        </nav>
      </div>
    </section>
  );
}
