"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRightIcon,
  CalendarDaysIcon,
  GlobeIcon,
  MapPinIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { formatUsd } from "@/lib/format";
import type {
  TourCountryOption,
  TourDestinationOption,
  TourFilter,
  TourSummaryDto,
} from "@/lib/tour-catalog";
import { cn } from "@/lib/utils";

interface TourListingBodyProps {
  countries: TourCountryOption[];
  destinations: TourDestinationOption[];
  tours: TourSummaryDto[];
  allTours: TourSummaryDto[];
  filter: TourFilter;
  initialQuery: string;
}

/**
 * Search bar + filter sidebar + results grid. The title search filters
 * client-side over the whole catalog and overrides the loc/country filter
 * while active, exactly like tondest's listing search. The ?loc= / ?country=
 * sidebar links are plain URLs — the server page parses them unchanged.
 */
export function TourListingBody({
  countries,
  destinations,
  tours,
  allTours,
  filter,
  initialQuery,
}: TourListingBodyProps) {
  const [query, setQuery] = useState(initialQuery);
  const [draft, setDraft] = useState(initialQuery);

  const trimmed = query.trim().toLowerCase();
  const searching = trimmed.length > 0;
  const visible = searching
    ? allTours.filter(
        (tour) =>
          tour.name.toLowerCase().includes(trimmed) ||
          tour.destination.toLowerCase().includes(trimmed),
      )
    : tours;

  const heading = searching
    ? "All Tour Packages"
    : filter.loc
      ? `Tours in ${filter.loc}`
      : filter.country
        ? `Tours in ${filter.country}`
        : "All Tour Packages";

  const activeChip = filter.loc ?? filter.country;

  return (
    <>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(draft);
        }}
        className="flex items-center gap-2 rounded-xl border bg-card p-2.5 shadow-sm"
      >
        <SearchIcon className="ml-1.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search a country or tour destination…"
          aria-label="Search tours"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        {activeChip && !searching && (
          <Button
            asChild
            variant="secondary"
            size="sm"
            className="gap-1.5 rounded-full"
          >
            <Link href="/tour-package">
              {activeChip}
              <XIcon />
            </Link>
          </Button>
        )}
        {searching && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="gap-1.5 rounded-full"
            onClick={() => {
              setDraft("");
              setQuery("");
            }}
          >
            {query}
            <XIcon />
          </Button>
        )}
        <Button type="submit" size="sm" className="shrink-0">
          Search
        </Button>
      </form>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-4">
          <Card className="gap-0 p-4">
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <GlobeIcon className="size-3.5" />
              Countries
            </h2>
            <ul className="mt-3 space-y-0.5 text-sm">
              <SidebarLink
                href="/tour-package"
                label="All"
                count={allTours.length}
                active={!filter.country && !filter.loc && !searching}
              />
              {countries.map((option) => (
                <SidebarLink
                  key={option.country}
                  href={`/tour-package?country=${encodeURIComponent(option.country)}`}
                  label={option.country}
                  count={option.count}
                  active={filter.country === option.country && !searching}
                />
              ))}
            </ul>
          </Card>
          <Card className="gap-0 p-4">
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <MapPinIcon className="size-3.5" />
              Destinations
            </h2>
            <ul className="mt-3 space-y-0.5 text-sm">
              <SidebarLink
                href="/tour-package"
                label="All"
                active={!filter.loc && !searching}
              />
              {destinations.map((option) => (
                <SidebarLink
                  key={`${option.country}-${option.destination}`}
                  href={`/tour-package?loc=${encodeURIComponent(option.destination)}`}
                  label={option.destination}
                  count={option.count}
                  active={filter.loc === option.destination && !searching}
                />
              ))}
            </ul>
          </Card>
          {(filter.loc || filter.country) && (
            <Link
              href="/tour-package"
              className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              <XIcon className="size-3.5" />
              Reset filters
            </Link>
          )}
        </aside>

        <section>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {heading} ·{" "}
              <span className="font-normal text-muted-foreground">
                {visible.length} packages
              </span>
            </h2>
            {(filter.loc || filter.country) && (
              <Link
                href="/tour-package"
                className="text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                View all
              </Link>
            )}
          </div>

          {!visible.length && (
            <Empty className="mt-6 border bg-card py-10">
              <EmptyMedia variant="icon">
                <SearchIcon />
              </EmptyMedia>
              <EmptyTitle>No tour packages found</EmptyTitle>
              <EmptyDescription>
                Nothing matches your search yet — try another destination.
              </EmptyDescription>
            </Empty>
          )}

          <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((tour, index) => (
              <TourCard key={tour.id} tour={tour} priority={index === 0} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function SidebarLink({
  href,
  label,
  count,
  active,
}: {
  href: string;
  label: string;
  count?: number;
  active?: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          "flex items-center justify-between gap-2 rounded-lg px-3 py-2 transition-colors",
          active
            ? "bg-secondary font-semibold text-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <span className="truncate">{label}</span>
        {count !== undefined && (
          <span className="text-xs text-muted-foreground/70">{count}</span>
        )}
      </Link>
    </li>
  );
}

/** House card idiom (see components/site/product-card.tsx). */
function TourCard({ tour, priority }: { tour: TourSummaryDto; priority: boolean }) {
  return (
    <Card className="group h-full gap-0 overflow-hidden py-0 transition-[border-color,box-shadow] hover:border-foreground/25 hover:shadow-md">
      <Link href={`/tour-package/${tour.slug}`} className="flex h-full flex-col">
        <div className="relative aspect-video w-full overflow-hidden bg-muted">
          {tour.imageUrl ? (
            <Image
              src={tour.imageUrl}
              alt={tour.imageAlt ?? tour.name}
              fill
              loading={priority ? "eager" : "lazy"}
              unoptimized
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground/50">
              <MapPinIcon className="size-12" />
            </div>
          )}
          {tour.packageTag && (
            <Badge className="absolute left-3 top-3 rounded-full text-[10px] uppercase tracking-wider">
              {tour.packageTag}
            </Badge>
          )}
          <Badge
            variant="secondary"
            className="absolute bottom-3 left-3 gap-1 rounded-full bg-black/50 text-white backdrop-blur-sm"
          >
            <MapPinIcon />
            {tour.destination}
          </Badge>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">
            {tour.name}
          </h3>
          <p className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <CalendarDaysIcon className="size-3.5" />
              {tour.durationDays} day{tour.durationDays > 1 ? "s" : ""}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPinIcon className="size-3.5" />
              {tour.destination}
            </span>
          </p>
          <div className="mt-4 flex items-end justify-between border-t pt-3">
            <div>
              <p className="text-[11px] text-muted-foreground">
                Starting from / person
              </p>
              <p className="text-lg font-semibold">
                {formatUsd(tour.priceFromUsd)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold">
              View
              <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
}
