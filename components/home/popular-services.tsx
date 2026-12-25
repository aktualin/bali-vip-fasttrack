"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import { packages } from "@/lib/bali-services";
import { sharedMediaUrl } from "@/lib/media-url";

// Show one option from each service before the remaining variants.
const featured = packages.filter(
  (item) => item.option === item.service.options[0],
);
const services = [
  ...featured,
  ...packages.filter((item) => !featured.includes(item)),
];

const filters = ["All", "Arrival", "Departure"];

export function PopularServices() {
  const [active, setActive] = useState("All");
  const rail = useRef<HTMLDivElement>(null);
  const visible = services.filter(
    ({ option }) =>
      active === "All" ||
      (active === "Arrival"
        ? option.label === "Arrival"
        : option.label !== "Arrival"),
  );

  return (
    <section
      id="services"
      className="scroll-mt-5 border-t border-slate-100 pt-8 sm:pt-10"
    >
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-navy-900 sm:text-[28px]">
            Popular services
          </h2>
        </div>
        <Link
          href="/cari/airport-service"
          className="shrink-0 text-sm font-semibold text-blue-600 hover:underline"
        >
          See all →
        </Link>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            aria-pressed={active === filter}
            onClick={() => {
              setActive(filter);
              rail.current?.scrollTo(0, 0);
            }}
            className="cursor-pointer whitespace-nowrap rounded-full border border-ivory-200 bg-white px-4 py-2 text-xs font-medium text-navy-900/60 transition hover:border-blue-500 hover:text-navy-900 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white sm:px-5 sm:text-sm"
          >
            {filter}
          </button>
        ))}
      </div>
      <div className="relative">
        <div
          ref={rail}
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pt-4 pb-3 [scrollbar-width:none] sm:gap-4"
        >
          {visible.map((item) => (
            <Link
              href={`/airport/${item.option.slug}`}
              key={item.option.name}
              className="group flex cursor-pointer text-left w-[72%] shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-white transition hover:-translate-y-1 sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-48px)/4)]"
            >
              <div className="relative aspect-[1.55] overflow-hidden rounded-2xl bg-ivory-100">
                <Image
                  src={sharedMediaUrl(`home/${item.option.photo}.webp`)}
                  alt=""
                  fill
                  unoptimized
                  className="object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-navy-900">
                  {item.option.label === "Arrival" ? "Arrival" : "Departure"}
                </span>
              </div>
              <div className="flex flex-1 flex-col px-1 pt-3.5">
                <p className="text-xs text-navy-900/60">Bali · DPS</p>
                <h3 className="mt-1 mb-2 text-base leading-snug font-semibold text-navy-900 sm:text-lg">
                  {item.title}
                </h3>
                <p className="mt-auto text-sm font-medium text-blue-600">
                  View rates &amp; book →
                </p>
              </div>
            </Link>
          ))}
        </div>
        {visible.length > 3 &&
          [-1, 1].map((direction) => (
            <button
              key={direction}
              aria-label={
                direction === 1 ? "Next services" : "Previous services"
              }
              onClick={() => {
                const list = rail.current;
                if (list)
                  list.scrollBy({
                    left: direction * (list.clientWidth - 32),
                    behavior: "smooth",
                  });
              }}
              className={`absolute top-[35%] hidden size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-ivory-200 bg-white text-blue-600 shadow-md transition hover:bg-blue-50 hover:text-blue-700 sm:grid ${visible.length === 4 ? "lg:hidden" : ""} ${direction === 1 ? "-right-4" : "-left-4"}`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d={direction === 1 ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} />
              </svg>
            </button>
          ))}
      </div>
    </section>
  );
}
