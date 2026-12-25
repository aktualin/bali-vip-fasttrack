"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  CarFrontIcon,
  ClockIcon,
  KeyRoundIcon,
  LuggageIcon,
  MapPinIcon,
  RefreshCwIcon,
  UserRoundIcon,
  UsersIcon,
} from "lucide-react";

import { InfiniteScroll } from "@/components/site/infinite-scroll";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { CarCard as CarCardData } from "@/lib/cars";
import { formatUsd } from "@/lib/format";
import { PER_PAGE } from "@/lib/pagination";

/**
 * Scroll-down car listing (owner decision: user pages never show numbered
 * pagination). The full filtered list arrives server-rendered; `shown`
 * reveals one PER_PAGE chunk at a time and mirrors progress into `?page=`
 * via replaceState inside the load-more handler (never during render).
 * Filter/sort changes re-render the page with a new key, resetting `shown`.
 * Cards follow the house ProductCard idiom (car rows carry specs, so they
 * use the same Card shell directly rather than the product DTO).
 */
export function CarResultsList({
  cars,
  initialPage,
  cardQuery,
}: {
  cars: CarCardData[];
  initialPage: number;
  /** Preserved search params (city/driver/dates) for the card links. */
  cardQuery: string;
}) {
  const [shown, setShown] = useState(initialPage * PER_PAGE);
  const shownCount = Math.min(shown, cars.length);
  const hasMore = shownCount < cars.length;
  const visible = useMemo(() => cars.slice(0, shownCount), [cars, shownCount]);

  function syncUrl(count: number) {
    const chunk = Math.ceil(count / PER_PAGE);
    const url = new URL(window.location.href);
    if (chunk > 1) url.searchParams.set("page", String(chunk));
    else url.searchParams.delete("page");
    window.history.replaceState(null, "", url);
  }

  function loadMore() {
    const next = Math.min(shown + PER_PAGE, cars.length);
    if (next <= shown) return;
    setShown(next);
    syncUrl(next);
  }

  return (
    <>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((car) => (
          <CarCard key={car.id} car={car} cardQuery={cardQuery} />
        ))}
      </div>
      <InfiniteScroll
        hasMore={hasMore}
        shownCount={shownCount}
        onLoadMore={loadMore}
        total={cars.length}
        unitLabel="cars"
      />
    </>
  );
}

function CarCard({ car, cardQuery }: { car: CarCardData; cardQuery: string }) {
  const profile = car.profile;
  const href = `/car-rental/${car.slug}${cardQuery ? `?${cardQuery}` : ""}`;
  const withDriver = car.packages.some((pkg) => pkg.driverOption === "WITH_DRIVER");

  return (
    <Card className="group h-full gap-0 overflow-hidden py-0 transition-[border-color,box-shadow] hover:border-foreground/25 hover:shadow-md">
      <Link href={href} className="flex h-full flex-col">
        <div className="relative flex h-40 items-center justify-center overflow-hidden bg-muted">
          {car.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={car.image.url}
              alt={car.image.alt ?? car.name}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <CarFrontIcon className="size-12 text-muted-foreground/50" aria-hidden />
          )}
          {/* Lead-time chip over the fleet photo. */}
          <Badge className="absolute top-2 left-2 gap-1 rounded-md bg-black/60 font-normal text-white">
            <ClockIcon />
            Min. {car.minAdvanceHours} hrs ahead
          </Badge>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="leading-snug font-semibold">
            {car.name}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              or similar {profile.vehicleClass}
            </span>
          </h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1" title="Seats">
              <UsersIcon className="size-3.5" />
              {profile.seats}
            </span>
            <span className="inline-flex items-center gap-1" title="Luggage">
              <LuggageIcon className="size-3.5" />
              {profile.luggage}
            </span>
            <span className="inline-flex items-center gap-1">
              <RefreshCwIcon className="size-3.5" />
              {profile.transmission === "AUTOMATIC" ? "Automatic" : "Manual"}
            </span>
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <MapPinIcon className="size-3.5" />
            {profile.city}
            {profile.area !== profile.city ? ` · ${profile.area}` : ""}
          </p>
          <p className="mt-2 flex flex-wrap gap-1.5">
            {profile.amenities.slice(0, 3).map((amenity) => (
              <Badge key={amenity} variant="secondary" className="font-normal">
                {amenity}
              </Badge>
            ))}
            {profile.fuel && (
              <Badge variant="secondary" className="font-normal">
                {profile.fuel}
              </Badge>
            )}
            <Badge variant="outline" className="gap-1 font-medium">
              {withDriver ? <UserRoundIcon /> : <KeyRoundIcon />}
              {withDriver ? "With Driver" : "Self-drive"}
            </Badge>
          </p>
          <div className="mt-auto flex items-end justify-between border-t pt-3">
            <div>
              <p className="text-[11px] text-muted-foreground">From / day</p>
              <p className="text-lg font-semibold">
                {formatUsd(car.fromPriceUsd)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold">
              View deal
              <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
}
