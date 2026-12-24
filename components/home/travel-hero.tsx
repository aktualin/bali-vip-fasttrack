"use client";

import Link from "next/link";

import { SearchPanel } from "@/components/site/search-panel";
import { baliAirport } from "@/lib/bali-services";
import { IslandSketch } from "./island-sketch";
import { ServiceIcon } from "./service-icon";
import styles from "./travel-hero.module.css";

const categories = [
  { icon: "plane", name: "Fast Track", query: "Fast Track" },
  { icon: "greet", name: "Meet & Greet", query: "Meet & Greet" },
  { icon: "lounge", name: "Lounge", query: "Lounge" },
] as const;

export function TravelHero() {
  return (
    <section className={styles.hero}>
      <div className={styles.panorama}>
        <IslandSketch />
      </div>
      <div className={styles.center}>
        <h1>Bali airport services</h1>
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
            airports={[baliAirport]}
            defaults={{ airport: baliAirport.code }}
          />
        </div>
        <nav className={styles.categories} aria-label="Travel services">
          {categories.map((category) => (
            <Link
              key={category.icon}
              href={
                "/cari/airport-service?q=" + encodeURIComponent(category.query)
              }
            >
              <span className={styles.icon}>
                <ServiceIcon icon={category.icon} />
              </span>
              {category.name}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
