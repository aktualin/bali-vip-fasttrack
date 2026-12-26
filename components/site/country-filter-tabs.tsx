"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PlaneIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductCardDTO } from "./product-card";

/**
 * Country chip rail + horizontally scrollable product strip (house card
 * idiom, compact variant). Chip state is client-side; links stay plain
 * product URLs.
 */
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
        {countries.map((country) => {
          const selected = active === country;
          return (
            <Button
              key={country}
              type="button"
              variant={selected ? "default" : "outline"}
              size="sm"
              aria-pressed={selected}
              onClick={() => {
                setActive(country);
                rail.current?.scrollTo(0, 0);
              }}
              className="shrink-0 rounded-full"
            >
              {country}
            </Button>
          );
        })}
      </div>
      {visible.length === 0 && (
        <p className="py-8 text-sm text-muted-foreground">
          No services available yet.
        </p>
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
              className="group flex w-[62%] shrink-0 snap-start flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-foreground/25 hover:shadow-md sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-64px)/5)]"
            >
              <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-muted">
                {product.imageUrl ? (
                  <Image
                    src={product.imageUrl}
                    alt=""
                    fill
                    unoptimized
                    className="object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <PlaneIcon className="size-10 text-muted-foreground/50" />
                )}
                {product.badge && (
                  <Badge className="absolute top-3 left-3 rounded-full text-[10px] uppercase tracking-wider">
                    {product.badge}
                  </Badge>
                )}
              </div>
              <div className="flex flex-1 flex-col p-3.5">
                <p className="text-xs text-muted-foreground">
                  {product.airportCity || product.country} ·{" "}
                  {product.airportCode || product.locationLabel}
                </p>
                <h3 className="mt-1 mb-4 text-sm leading-snug font-semibold sm:text-base">
                  {product.name.split(" — ")[0]}
                </h3>
                <p className="mt-auto text-[11px] text-muted-foreground">From</p>
                <p className="text-base font-semibold sm:text-lg">
                  {formatUsd(product.priceFromUsd)}
                </p>
              </div>
            </Link>
          ))}
        </div>
        {visible.length > 5 &&
          [-1, 1].map((direction) => (
            <Button
              key={direction}
              variant="outline"
              size="icon"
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
              className={cn(
                "absolute top-1/2 hidden size-9 -translate-y-1/2 rounded-full shadow-md sm:inline-flex",
                direction === 1 ? "-right-4" : "-left-4",
              )}
            >
              {direction === 1 ? <ChevronRightIcon /> : <ChevronLeftIcon />}
            </Button>
          ))}
      </div>
    </div>
  );
}
