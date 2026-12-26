"use client";

import { categories as productCategories } from "@/lib/categories";
import type { CarCityOption } from "@/lib/cars";
import type {
  TourCountryOption,
  TourDestinationOption,
} from "@/lib/tour-catalog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import {
  Car,
  ChevronDown,
  Clock,
  Map,
  Plane,
  Search,
  Ticket,
  TicketCheck,
  X,
} from "lucide-react";

import { CarRentalSearch } from "@/components/home/car-rental-search";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  PassengerFields,
  passengerSummary,
  type PassengerCounts,
} from "./passenger-counter";

export interface AirportOption {
  code: string;
  name: string;
  city: string;
  country: string;
}

export interface SearchDefaults {
  airport?: string;
  date?: string;
  adults?: number;
  children?: number;
  infants?: number;
}

// The store never changes identity-wise (no subscribe notifications); it is
// only a vehicle to read Date.now() exclusively on the client, after
// hydration — reading it during render would break the prerender
// (cacheComponents). Minute-granularity keeps the snapshot stable.
const noopSubscribe = () => () => {};

// Earliest selectable slot is 3 hours from now — the shortest advance-booking
// lead on the site (products may require more; the server action re-validates
// per product). The +8 offset renders the floor in Bali time (WITA, UTC+8),
// because toISOString() is UTC while the picker shows Bali local time.
function getMinSlotSnapshot(): string {
  return new Date(Date.now() + (3 + 8) * 3600000).toISOString().slice(0, 16);
}

const getEmptySnapshot = () => "";

/**
 * shadcn-styled search card: a neutral pill tab rail (Airport Service / Car
 * Rental / Tour Package / Activities) stacked over the top edge of a Card.
 * This rail is the ONLY category tab bar on the page — it switches every
 * panel inside the card: the airport + date & time + passenger form that
 * submits to /cari/airport-service (airport picker groups airports by
 * country with a "List All" entry), the tour country/destination search
 * when tour data is passed in, and a coming-soon note with a directory link
 * for the categories without a live panel yet. All query params and the
 * client time store are unchanged by the restyle.
 */
const categories = [
  { key: "airport", icon: Plane, label: "Airport Service" },
  { key: "car", icon: Car, ...productCategories.CAR_RENTAL },
  { key: "tour", icon: Map, ...productCategories.TOUR_PACKAGE },
  { key: "activity", icon: Ticket, ...productCategories.ACTIVITY },
] as const;

type CategoryKey = (typeof categories)[number]["key"];

/** Soft circle with an ×, clears one field (clear affordance). */
function ClearButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full bg-muted text-muted-foreground transition hover:bg-muted/70 hover:text-foreground"
    >
      <X className="size-3" strokeWidth={3} aria-hidden />
    </button>
  );
}

/** Grey inset cell holding a stacked label + control (tiket-style field). */
const fieldCell =
  "flex min-h-16 items-center gap-1.5 rounded-xl bg-muted/60 px-4 py-2 ring-1 ring-inset ring-border/60 transition focus-within:ring-2 focus-within:ring-ring/40";
const fieldCaption = "text-xs font-medium text-muted-foreground";

export function SearchPanel({
  airports,
  defaults,
  carDestinations,
  tourCountries,
  tourDestinations,
}: {
  airports: AirportOption[];
  defaults?: SearchDefaults;
  /** Live city/car counts for the Car Rental tab's search panel; without
   * them the tab falls back to the coming-soon panel with a directory link. */
  carDestinations?: CarCityOption[];
  /** Live tour counts for the Tour Package tab's dropdown; without them
   * the tab falls back to the coming-soon panel with a directory link. */
  tourCountries?: TourCountryOption[];
  tourDestinations?: TourDestinationOption[];
}) {
  const router = useRouter();
  const [category, setCategory] = useState<CategoryKey>("airport");
  const [airport, setAirport] = useState(defaults?.airport ?? "");
  const [airportOpen, setAirportOpen] = useState(false);
  const [airportUp, setAirportUp] = useState(false);
  // Cap the panel to the space actually available on its side at open time,
  // so it never extends past the viewport even if the smooth scrollIntoView
  // below is interrupted.
  const [airportMaxH, setAirportMaxH] = useState(320);
  const [airportQuery, setAirportQuery] = useState("");
  const [dateTime, setDateTime] = useState(defaults?.date ?? "");
  const [counts, setCounts] = useState<PassengerCounts>({
    adults: defaults?.adults ?? 1,
    children: defaults?.children ?? 0,
    infants: defaults?.infants ?? 0,
  });
  const [showPassengers, setShowPassengers] = useState(false);
  const tabRail = useRef<HTMLDivElement>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (airport) params.set("airport", airport);
    if (dateTime) params.set("date", dateTime);
    params.set("adults", String(counts.adults));
    params.set("children", String(counts.children));
    params.set("infants", String(counts.infants));
    router.push(`/cari/airport-service?${params.toString()}`);
  }

  // Earliest selectable date: services need advance booking. Empty string
  // on the server/static shell, real value after hydration. Server-side
  // checks (createBooking action) stay authoritative.
  const minDate = useSyncExternalStore(
    noopSubscribe,
    getMinSlotSnapshot,
    getEmptySnapshot,
  );

  const selected = airports.find((option) => option.code === airport);

  // Airports grouped by country, countries in first-seen order.
  const groups: { country: string; items: AirportOption[] }[] = [];
  for (const option of airports) {
    const last = groups[groups.length - 1];
    if (last && last.country === option.country) last.items.push(option);
    else groups.push({ country: option.country, items: [option] });
  }

  const activeCategory = categories.find((item) => item.key === category);

  // Airport picker search — matches code, city, name, or country.
  const airportNeedle = airportQuery.trim().toLowerCase();
  const filteredAirportGroups = groups
    .map((group) =>
      !airportNeedle
        ? group
        : {
            country: group.country,
            items: group.items.filter((option) =>
              [option.code, option.city, option.name, group.country]
                .join(" ")
                .toLowerCase()
                .includes(airportNeedle),
            ),
          },
    )
    .filter((group) => group.items.length > 0);

  return (
    <div className="relative">
      {/* Product tab bar: neutral pill card with its own shadow, stacked over
          the top edge of the search card; scrolls horizontally with an arrow
          button on narrow screens. */}
      <div className="absolute -top-7 left-1/2 z-20 flex w-max max-w-full -translate-x-1/2 items-center rounded-full bg-card p-1.5 shadow-lg ring-1 ring-foreground/10">
        <div
          ref={tabRail}
          role="tablist"
          aria-label="Search category"
          className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:overflow-visible"
        >
          {categories.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={category === item.key}
              onClick={() => setCategory(item.key)}
              className={cn(
                "flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2.5 text-sm transition focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 sm:px-4",
                category === item.key
                  ? "bg-primary font-bold text-primary-foreground"
                  : "font-semibold text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <item.icon className="size-4 leading-none" aria-hidden />
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Scroll categories"
          onClick={() => {
            const rail = tabRail.current;
            if (rail)
              rail.scrollBy({
                left: rail.clientWidth - 56,
                behavior: "smooth",
              });
          }}
          className="mr-0.5 ml-1 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-card text-foreground shadow-sm ring-1 ring-foreground/10 transition hover:text-primary md:hidden"
        >
          <Search className="size-4" aria-hidden />
        </button>
      </div>

      <Card className="rounded-3xl bg-card px-4 pt-12 pb-5 shadow-md ring-1 ring-foreground/10 sm:px-8 sm:pb-6 lg:px-10">
        {category === "airport" ? (
          <>
            {/* Option row: passenger selector with icon + chevron, divider,
                advance-booking note. */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-1">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowPassengers((open) => !open)}
                  aria-expanded={showPassengers}
                  className="flex cursor-pointer items-center gap-2.5 rounded-full py-1 text-[15px] font-bold text-foreground"
                >
                  <TicketCheck
                    className="size-5 text-muted-foreground"
                    aria-hidden
                  />
                  {passengerSummary(counts)}
                  <ChevronDown
                    className={cn(
                      "size-4 text-muted-foreground transition",
                      showPassengers && "rotate-180",
                    )}
                    aria-hidden
                  />
                </button>
                {showPassengers && (
                  <div className="absolute left-0 z-30 mt-3 w-[290px] rounded-2xl bg-popover p-4 text-popover-foreground shadow-lg ring-1 ring-foreground/10">
                    <PassengerFields counts={counts} onChange={setCounts} />
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-3 w-full"
                      onClick={() => setShowPassengers(false)}
                    >
                      Done
                    </Button>
                  </div>
                )}
              </div>
              <span
                aria-hidden
                className="hidden h-6 w-px bg-border sm:block"
              />
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                Advance booking — earliest slot 3 hours from now.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]"
            >
              <div
                className="relative"
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    setAirportOpen(false);
                }}
              >
                <div className={fieldCell}>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={airportOpen}
                    onClick={(event) => {
                      // Read the rect synchronously: React clears
                      // currentTarget before the state updater runs.
                      const trigger = event.currentTarget as HTMLElement;
                      const rect = trigger.getBoundingClientRect();
                      const below = window.innerHeight - rect.bottom;
                      const up = below < 344 && rect.top > below;
                      setAirportUp(up);
                      // Only nudge the page when the chosen side really is
                      // too short for the full panel — a desktop with room
                      // below must NOT jump on click.
                      const willScroll = (up ? rect.top : below) < 344;
                      if (willScroll)
                        trigger.scrollIntoView({
                          block: up ? "end" : "start",
                          behavior: "smooth",
                        });
                      // maxHeight = what the side actually offers (after the
                      // nudge, the trigger sits at the opposite edge).
                      const available = willScroll
                        ? window.innerHeight - 64
                        : up
                          ? rect.top
                          : below;
                      setAirportMaxH(
                        Math.max(160, Math.min(320, available - 24)),
                      );
                      setAirportOpen((open) => {
                        if (!open) setAirportQuery("");
                        return !open;
                      });
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer flex-col items-start justify-center py-0.5 text-left"
                  >
                    <span className={fieldCaption}>Airport</span>
                    <span className="flex w-full items-center gap-2">
                      <span
                        className={cn(
                          "truncate text-[15px] font-bold",
                          selected ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {selected
                          ? `${selected.code} · ${selected.city} · ${selected.name
                              .replace("I Gusti ", "")
                              .replace(" International Airport", "")}`
                          : "Select airport"}
                      </span>
                      <ChevronDown
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground",
                          airportOpen && "rotate-180",
                        )}
                        aria-hidden
                      />
                    </span>
                  </button>
                  {selected && (
                    <ClearButton
                      label="Clear airport"
                      onClick={() => setAirport("")}
                    />
                  )}
                </div>
                {airportOpen && (
                  <div
                    role="listbox"
                    aria-label="Airport"
                    style={{ maxHeight: airportMaxH }}
                    className={cn(
                      "absolute left-0 z-30 w-[min(360px,calc(100vw-2.5rem))] overflow-auto rounded-2xl bg-popover py-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10",
                      airportUp ? "bottom-full mb-2" : "top-full mt-2",
                    )}
                  >
                    <div className="p-1.5">
                      <input
                        value={airportQuery}
                        onChange={(event) => setAirportQuery(event.target.value)}
                        onKeyDown={(event) => event.key === "Escape" && setAirportOpen(false)}
                        placeholder="Search airport, city or country…"
                        aria-label="Search airport"
                        className="w-full rounded-xl bg-muted/60 px-3 py-2 text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground focus:bg-muted"
                      />
                    </div>
                    <button
                      type="button"
                      role="option"
                      aria-selected={airport === ""}
                      onClick={() => {
                        setAirport("");
                        setAirportOpen(false);
                      }}
                      className={cn(
                        "block w-full px-3 py-2.5 text-center text-sm font-semibold transition",
                        airport === ""
                          ? "bg-primary/10 text-primary"
                          : "text-foreground hover:bg-muted",
                      )}
                    >
                      List All
                    </button>
                    {filteredAirportGroups.length === 0 && (
                      <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                        No airport matches “{airportQuery.trim()}”
                      </p>
                    )}
                    {filteredAirportGroups.map((group) => (
                      <div key={group.country}>
                        <p className="bg-muted/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                          {group.country}
                        </p>
                        {group.items.map((option) => (
                          <button
                            key={option.code}
                            type="button"
                            role="option"
                            aria-selected={airport === option.code}
                            onClick={() => {
                              setAirport(option.code);
                              setAirportOpen(false);
                            }}
                            className={cn(
                              "block w-full px-3 py-2 text-left transition hover:bg-muted",
                              airport === option.code && "bg-primary/5",
                            )}
                          >
                            <span className="block text-sm font-semibold text-foreground">
                              {option.country}, {option.city}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {option.code} - {option.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Label className={cn(fieldCell, "cursor-text")}>
                <span className="flex min-w-0 flex-1 flex-col justify-center py-0.5">
                  <span className={fieldCaption}>Date &amp; Time</span>
                  <Input
                    type="datetime-local"
                    value={dateTime}
                    min={minDate || undefined}
                    onChange={(event) => setDateTime(event.target.value)}
                    className={cn(
                      "h-auto w-full border-0 bg-transparent p-0 text-[15px] font-bold focus-visible:ring-0 dark:bg-transparent",
                      dateTime ? "text-foreground" : "text-muted-foreground",
                    )}
                  />
                </span>
                {dateTime && (
                  <ClearButton
                    label="Clear date & time"
                    onClick={() => setDateTime("")}
                  />
                )}
              </Label>

              <Button
                type="submit"
                size="lg"
                className="h-16 gap-2 px-8 text-[15px] font-bold sm:col-span-2 lg:col-span-1 lg:w-auto"
              >
                <Search aria-hidden />
                Search Airport Service
              </Button>
            </form>
          </>
        ) : category === "car" && carDestinations ? (
          <CarRentalSearch destinations={carDestinations} />
        ) : category === "tour" && tourCountries && tourDestinations ? (
          <TourSearch
            countries={tourCountries}
            destinations={tourDestinations}
          />
        ) : (
          /* Coming-soon panel: status note plus the category directory link
             (car rental / activities / tour fallback). */
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3 ring-1 ring-inset ring-border/60">
            <p className="text-sm text-muted-foreground">
              {activeCategory?.label} is coming soon — airport services are
              open for booking now.
            </p>
            {activeCategory && "directory" in activeCategory ? (
              <Button asChild className="gap-1">
                <Link href={activeCategory.directory}>
                  Browse {activeCategory.label}
                </Link>
              </Button>
            ) : null}
          </div>
        )}

        {/* Info row under a thin divider: real site feature (booking lookup),
            no invented discounts. */}
        <div className="mt-6 flex items-start gap-2.5 border-t pt-4 text-sm text-muted-foreground">
          <Ticket
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden
          />
          <p>
            Already have a booking code? Look up your voucher anytime.{" "}
            <Link
              href="/cek-booking"
              className="font-bold text-primary underline-offset-4 hover:underline"
            >
              Check booking
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}

/**
 * Tour Package panel inside the card: free-text search over countries and
 * destinations with a dropdown of live package counts, deep-linking into
 * /tour-package (?q / ?country / ?loc). Ported from the old hero tab widget
 * so the single pill rail owns every category panel.
 */
function TourSearch({
  countries,
  destinations,
}: {
  countries: TourCountryOption[];
  destinations: TourDestinationOption[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);

  const trimmed = draft.trim().toLowerCase();
  const shownDestinations = trimmed
    ? destinations.filter(
        (option) =>
          option.destination.toLowerCase().includes(trimmed) ||
          option.country.toLowerCase().includes(trimmed),
      )
    : destinations;
  const shownCountries = trimmed
    ? countries.filter((option) =>
        option.country.toLowerCase().includes(trimmed),
      )
    : countries;

  return (
    <div className="relative mt-5">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          router.push(
            trimmed
              ? `/tour-package?q=${encodeURIComponent(draft.trim())}`
              : "/tour-package",
          );
        }}
        className={cn(fieldCell, "gap-3")}
      >
        <Search
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
        <input
          value={draft}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            setDraft(event.target.value);
            setOpen(true);
          }}
          placeholder="Search country or destination…"
          aria-label="Search country or destination"
          className="min-w-0 flex-1 bg-transparent text-[15px] font-bold text-foreground outline-none placeholder:font-medium placeholder:text-muted-foreground"
        />
        <Button type="submit" size="lg" className="shrink-0 px-5">
          Search Tours
        </Button>
      </form>

      {open && (shownCountries.length > 0 || shownDestinations.length > 0) && (
        // preventDefault on mousedown keeps the input focused, so the panel
        // stays mounted until the click on a destination link completes
        // (otherwise onBlur unmounts it mid-click and the click lands on
        // whatever sits beneath the dropdown).
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl bg-popover p-4 text-popover-foreground shadow-lg ring-1 ring-foreground/10"
        >
          {shownCountries.length > 0 && (
            <>
              <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                Countries
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {shownCountries.map((option) => (
                  <Link
                    key={option.country}
                    href={`/tour-package?country=${encodeURIComponent(option.country)}`}
                    className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition hover:border-primary/40 hover:bg-primary/5"
                  >
                    <span className="font-semibold text-foreground">
                      {option.country}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {option.count} packages
                    </span>
                  </Link>
                ))}
              </div>
            </>
          )}
          {shownDestinations.length > 0 && (
            <>
              <p className="mt-4 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                Popular destinations
              </p>
              <ul className="mt-2 divide-y">
                {shownDestinations.map((option) => (
                  <li key={`${option.country}-${option.destination}`}>
                    <Link
                      href={`/tour-package?loc=${encodeURIComponent(option.destination)}`}
                      className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition hover:bg-muted"
                    >
                      <span>
                        <span className="block font-semibold text-foreground">
                          {option.destination}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {option.country}
                        </span>
                      </span>
                      <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                        {option.count} packages
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
