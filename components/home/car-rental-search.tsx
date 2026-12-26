"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { CalendarDays, Car, MapPin, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/searchable-select";
import { Label } from "@/components/ui/label";
import type { CarCityOption } from "@/lib/cars";
import { RENTAL_TIME_OPTIONS } from "@/lib/rental-times";

const noopSubscribe = () => () => {};

// Earliest pickup day reads Date.now(), which must not run during prerender
// (cacheComponents): empty server snapshot, real value after hydration. The
// server action re-validates the lead time authoritatively.
const getMinDate = () =>
  new Date(Date.now() + (24 + 8) * 3600000).toISOString().slice(0, 10);
const getEmpty = () => "";

// Composite field box (icon + control [+ divider + time select]) styled on
// the shadcn input tokens; the control inside is borderless so the box owns
// the border/focus ring, matching the house form idiom.
const fieldClass =
  "flex min-h-14 items-center gap-2 rounded-xl border border-input bg-background px-3.5 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50";
const bareControlClass =
  "min-w-0 flex-1 border-0 bg-transparent px-0 text-[15px] font-semibold text-foreground shadow-none outline-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent";
const labelCls = "text-center text-sm text-foreground";
// Time trigger dressed as the hero field's bare inline control.
const bareTimeTrigger =
  "h-auto border-0 bg-transparent py-0 pl-2 pr-1 text-[15px] font-semibold focus-visible:ring-0 dark:bg-transparent";

/**
 * Tiket.com-style car-rental search form for the home hero (reference
 * design): city field with a "Top destinations" photo-tile dropdown, driver
 * option radio box, start & end date + time, search CTA. Sits INSIDE the
 * SearchPanel card surface, so it renders as a form strip, not its own Card.
 * Submits a GET to /car-rental so results stay shareable and
 * prerender-friendly — the query params (city/driver/from/to/ft/rt) and the
 * radio values ("with"/"self") are the listing page's contract, unchanged.
 */
export function CarRentalSearch({
  destinations,
}: {
  destinations: CarCityOption[];
}) {
  const router = useRouter();
  const [city, setCity] = useState("");
  const [open, setOpen] = useState(false);
  const [driver, setDriver] = useState<"with" | "self">("with");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [ft, setFt] = useState("10:00");
  const [rt, setRt] = useState("10:00");

  const minDate = useSyncExternalStore(noopSubscribe, getMinDate, getEmpty);

  const trimmed = city.trim().toLowerCase();
  const shown = trimmed
    ? destinations.filter((option) =>
        option.city.toLowerCase().includes(trimmed),
      )
    : destinations;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const query = new URLSearchParams();
    if (city.trim()) query.set("city", city.trim());
    query.set("driver", driver);
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    query.set("ft", ft);
    query.set("rt", rt);
    router.push(`/car-rental?${query.toString()}`);
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto grid max-w-4xl gap-x-6 gap-y-4 px-1 py-2 sm:grid-cols-6"
    >
      {/* City with top-destinations tile dropdown */}
      <div
        className="relative sm:col-span-4"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setOpen(false);
        }}
      >
        <Label className={labelCls}>City :</Label>
        <div className={`${fieldClass} mt-2`}>
          <MapPin aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={city}
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setCity(event.target.value);
              setOpen(true);
            }}
            placeholder="Airport, city, area…"
            aria-label="City or area"
            className={`${bareControlClass} py-3 font-semibold placeholder:font-normal placeholder:text-muted-foreground`}
          />
          {city && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Clear city"
              onClick={() => setCity("")}
              className="shrink-0 rounded-full bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            >
              <X />
            </Button>
          )}
        </div>
        {open && shown.length > 0 && (
          // mousedown preventDefault keeps the input focused until the click
          // on a tile completes (otherwise onBlur unmounts the panel first).
          <div
            onMouseDown={(event) => event.preventDefault()}
            className="absolute inset-x-0 top-full z-30 mt-2 rounded-xl bg-popover p-5 text-popover-foreground shadow-lg ring-1 ring-foreground/10"
          >
            <p className="text-center text-sm font-semibold">
              Top destinations
            </p>
            <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3">
              {shown.map((option) => (
                <button
                  key={option.city}
                  type="button"
                  onClick={() => {
                    setCity(option.city);
                    setOpen(false);
                  }}
                  className="group cursor-pointer text-left"
                >
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-muted">
                    {option.imageUrl ? (
                      <Image
                        src={option.imageUrl}
                        alt={option.imageAlt ?? option.city}
                        fill
                        unoptimized
                        sizes="(min-width: 640px) 33vw, 50vw"
                        className="object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-muted-foreground/60">
                        <Car className="size-8" />
                      </span>
                    )}
                  </span>
                  <span className="mt-2 block text-sm font-semibold group-hover:underline group-hover:underline-offset-4">
                    {option.city}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {option.count} cars
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Driver option */}
      <div className="sm:col-span-2">
        <Label className={labelCls}>Driver Option :</Label>
        <div
          role="radiogroup"
          aria-label="Driver option"
          className="mt-2 flex min-h-14 flex-wrap items-center justify-center gap-x-5 gap-y-1 rounded-xl border border-input bg-muted/40 px-4"
        >
          {(
            [
              ["with", "With Driver"],
              ["self", "Self-drive"],
            ] as const
          ).map(([value, label]) => (
            <Label
              key={value}
              className="cursor-pointer gap-1.5 text-sm font-semibold"
            >
              <input
                type="radio"
                name="heroDriverOption"
                checked={driver === value}
                onChange={() => setDriver(value)}
                className="h-4 w-4 accent-primary"
              />
              {label}
            </Label>
          ))}
        </div>
      </div>

      {/* Start date & time */}
      <div className="sm:col-span-3">
        <Label className={labelCls}>Start Date &amp; Time of Use :</Label>
        <div className={`${fieldClass} mt-2`}>
          <CalendarDays
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
          <input
            type="date"
            value={from}
            min={minDate || undefined}
            onChange={(event) => {
              setFrom(event.target.value);
              if (to && to < event.target.value) setTo(event.target.value);
            }}
            aria-label="Start date of use"
            className={`${bareControlClass} py-3`}
          />
          <span aria-hidden className="h-6 w-px bg-border" />
          <SearchableSelect
            value={ft}
            onChange={setFt}
            options={RENTAL_TIME_OPTIONS.map((time) => ({
              value: time,
              label: time,
            }))}
            searchPlaceholder="Type a time, e.g. 10"
            ariaLabel="Pickup time"
            triggerClassName={bareTimeTrigger}
          />
        </div>
      </div>

      {/* End date & time */}
      <div className="sm:col-span-3">
        <Label className={labelCls}>End Date &amp; Time of Use :</Label>
        <div className={`${fieldClass} mt-2`}>
          <CalendarDays
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
          <input
            type="date"
            value={to}
            min={from || minDate || undefined}
            onChange={(event) => setTo(event.target.value)}
            aria-label="End date of use"
            className={`${bareControlClass} py-3`}
          />
          <span aria-hidden className="h-6 w-px bg-border" />
          <SearchableSelect
            value={rt}
            onChange={setRt}
            options={RENTAL_TIME_OPTIONS.map((time) => ({
              value: time,
              label: time,
            }))}
            searchPlaceholder="Type a time, e.g. 10"
            ariaLabel="Return time"
            triggerClassName={bareTimeTrigger}
          />
        </div>
      </div>

      <div className="flex justify-end sm:col-span-6">
        <Button
          type="submit"
          className="h-11 gap-2 rounded-xl px-8 text-sm font-semibold"
        >
          <Search aria-hidden />
          SEARCH CAR RENTAL
        </Button>
      </div>
    </form>
  );
}
