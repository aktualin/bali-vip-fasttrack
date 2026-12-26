"use client";

import { formatUsd } from "@/lib/format";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { packages } from "@/lib/bali-services";
import { ServiceIcon } from "./service-icon";

// Show one option from each service before the remaining variants.
const featured = packages.filter(
  (item) => item.option === item.service.options[0],
);
const services = [
  ...featured,
  ...packages.filter((item) => !featured.includes(item)),
];

const filters = ["All", "Arrival", "Departure"];

export function PopularServices({
  images,
  prices,
}: {
  /** Admin-uploaded photo per product slug; cards fall back to a service icon. */
  prices: Record<string, number>;
  images?: Record<string, string | null>;
}) {
  const [active, setActive] = useState("All");
  const rail = useRef<HTMLDivElement>(null);
  const visible = services.filter(
    ({ option }) =>
      (option.label !== "Arrival" || prices[option.slug] > 0) &&
      (active === "All" ||
        (active === "Arrival"
          ? option.label === "Arrival"
          : option.label !== "Arrival")),
  );

  return (
    <section id="services" className="scroll-mt-5 border-t pt-8 sm:pt-10">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-[28px]">
            Popular services
          </h2>
        </div>
        <Button asChild variant="link" className="shrink-0 gap-1 px-0 text-sm">
          <Link href="/cari/airport-service">
            See all
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filters.map((filter) => (
          <Button
            key={filter}
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={active === filter}
            onClick={() => {
              setActive(filter);
              rail.current?.scrollTo(0, 0);
            }}
            className="cursor-pointer whitespace-nowrap rounded-full px-4 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:px-5"
          >
            {filter}
          </Button>
        ))}
      </div>
      <div className="relative">
        <div
          ref={rail}
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pt-4 pb-3 [scrollbar-width:none] sm:gap-4"
        >
          {!visible.length && (
            <p className="py-6 text-sm text-muted-foreground" role="status">
              No arrival services are available to book right now.
            </p>
          )}
          {visible.map((item) => (
            <Card
              key={item.option.name}
              className="group w-[72%] shrink-0 snap-start gap-0 overflow-hidden py-0 transition-[border-color,box-shadow] hover:border-foreground/25 hover:shadow-md sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-48px)/4)]"
            >
              <Link
                href={`/airport/${item.option.slug}`}
                className="flex h-full flex-col"
              >
                <div className="relative flex aspect-[1.55] items-center justify-center overflow-hidden bg-muted">
                  {images?.[item.option.slug] ? (
                    <Image
                      src={images[item.option.slug]!}
                      alt=""
                      fill
                      unoptimized
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <ServiceIcon
                      icon={item.option.photo === "lounge" ? "lounge" : "plane"}
                      className="size-12 text-muted-foreground/60"
                    />
                  )}
                  <Badge className="absolute left-3 top-3 rounded-full text-[10px] uppercase tracking-wider">
                    {item.option.label === "Arrival" ? "Arrival" : "Departure"}
                  </Badge>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Bali · DPS
                  </p>
                  <h3 className="mt-1 flex-1 font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">
                    {item.title}
                  </h3>
                  <div className="mt-4 flex items-center justify-between border-t pt-3">
                    {item.option.label === "Arrival" && (
                      <span className="text-sm font-semibold">
                        From {formatUsd(prices[item.option.slug])}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs font-semibold">
                      View details
                      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            </Card>
          ))}
        </div>
        {visible.length > 3 &&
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
              className={`absolute top-[35%] hidden size-10 -translate-y-1/2 bg-background shadow-md sm:grid ${visible.length === 4 ? "lg:hidden" : ""} ${direction === 1 ? "-right-4" : "-left-4"}`}
            >
              {direction === 1 ? (
                <ChevronRight aria-hidden />
              ) : (
                <ChevronLeft aria-hidden />
              )}
            </Button>
          ))}
      </div>
    </section>
  );
}
