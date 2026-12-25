"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import { formatUsd } from "@/lib/format";
import { sharedMediaUrl } from "@/lib/media-url";
import type { ProductCardDTO } from "./product-card";

export function CountryFilterTabs({
  products,
}: {
  products: ProductCardDTO[];
}) {
  const countries = [
    "All",
    ...Array.from(new Set(products.map((product) => product.country))).sort(),
  ];
  const [active, setActive] = useState("All");
  const rail = useRef<HTMLDivElement>(null);
  const visible =
    active === "All"
      ? products
      : products.filter((product) => product.country === active);

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {countries.map((country) => (
          <button
            key={country}
            type="button"
            aria-pressed={active === country}
            onClick={() => {
              setActive(country);
              rail.current?.scrollTo(0, 0);
            }}
            className="cursor-pointer whitespace-nowrap rounded-full border border-ivory-300 bg-white px-4 py-2 text-xs font-medium text-navy-900/60 transition hover:border-blue-500 hover:text-navy-900 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-blue-300 sm:px-5 sm:text-sm"
          >
            {country}
          </button>
        ))}
      </div>
      {visible.length === 0 && (
        <p className="py-8">No services available yet.</p>
      )}
      <div className="relative">
        <div
          ref={rail}
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pt-4 pb-3 [scrollbar-width:none] sm:gap-4"
        >
          {visible.map((product) => (
            <Link
              key={product.slug}
              href={`/airport/${product.slug}`}
              className="group flex w-[62%] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-ivory-200 bg-white shadow-[0_2px_12px_#071b3314] transition hover:-translate-y-1 hover:border-blue-400 sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-64px)/5)]"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-ivory-100">
                <Image
                  src={product.imageUrl || sharedMediaUrl("home/flight.webp")}
                  alt=""
                  fill
                  unoptimized
                  className="object-cover transition duration-300 group-hover:scale-105"
                />
                {product.badge && (
                  <span className="absolute top-3 left-3 rounded-full bg-navy-900/90 px-2.5 py-1 text-[10px] font-bold tracking-wider text-blue-300">
                    {product.badge}
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col p-3.5">
                <p className="text-xs text-navy-900/50">
                  {product.airportCity || product.country} ·{" "}
                  {product.airportCode || product.locationLabel}
                </p>
                <h3 className="mt-1 mb-4 font-display text-sm leading-snug font-semibold text-navy-900 sm:text-base">
                  {product.name.split(" — ")[0]}
                </h3>
                <p className="mt-auto text-xs text-slate-500">From</p>
                <p className="font-semibold text-blue-600 sm:text-lg">
                  {formatUsd(product.priceFromUsd)}
                </p>
              </div>
            </Link>
          ))}
        </div>
        {visible.length > 5 &&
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
              className={`absolute top-1/2 hidden size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-ivory-200 bg-white text-blue-600 shadow-md transition hover:bg-navy-900 hover:text-blue-300 sm:grid ${direction === 1 ? "-right-4" : "-left-4"}`}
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
    </div>
  );
}
