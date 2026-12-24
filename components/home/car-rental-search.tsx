"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import type { CarCityOption } from "@/lib/cars";
import { RENTAL_TIME_OPTIONS } from "@/lib/rental-times";

const noopSubscribe = () => () => {};

// Earliest pickup day reads Date.now(), which must not run during prerender
// (cacheComponents): empty server snapshot, real value after hydration. The
// server action re-validates the lead time authoritatively.
const getMinDate = () =>
  new Date(Date.now() + (24 + 8) * 3600000).toISOString().slice(0, 10);
const getEmpty = () => "";

const labelClass = "text-center text-sm font-bold text-[#33475b]";
const fieldClass =
  "flex min-h-14 items-center gap-2 rounded-xl border border-[#e4e9f0] bg-[#f7f8fa] px-3.5";

/**
 * Tiket.com-style car-rental search card for the home hero (reference
 * design): city field with a "Top destinations" photo-tile dropdown, driver
 * option radio box, start & end date + time, orange search CTA. Submits a
 * GET to /car-rental so results stay shareable and prerender-friendly.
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
        <p className={labelClass}>City :</p>
        <div className={`${fieldClass} mt-2 bg-white`}>
          <span aria-hidden>📍</span>
          <input
            value={city}
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setCity(event.target.value);
              setOpen(true);
            }}
            placeholder="Airport, city, area…"
            aria-label="City or area"
            className="min-w-0 flex-1 bg-transparent py-3 text-[15px] font-semibold text-[#112038] outline-none placeholder:font-normal placeholder:text-[#9aa7b8]"
          />
          {city && (
            <button
              type="button"
              aria-label="Clear city"
              onClick={() => setCity("")}
              className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full bg-[#dfe5ec] text-[#5a6a80] hover:bg-[#cfd8e2]"
            >
              ×
            </button>
          )}
        </div>
        {open && shown.length > 0 && (
          // mousedown preventDefault keeps the input focused until the click
          // on a tile completes (otherwise onBlur unmounts the panel first).
          <div
            onMouseDown={(event) => event.preventDefault()}
            className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl bg-white p-5 shadow-[0_18px_50px_#071b3329]"
          >
            <p className="text-center text-sm font-bold text-[#33475b]">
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
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-ivory-100">
                    {option.imageUrl ? (
                      <Image
                        src={option.imageUrl}
                        alt={option.imageAlt ?? option.city}
                        fill
                        unoptimized
                        sizes="(min-width: 640px) 33vw, 50vw"
                        className="object-cover transition group-hover:scale-105"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-3xl">
                        🚗
                      </span>
                    )}
                  </span>
                  <span className="mt-2 block text-sm font-bold text-[#112038] group-hover:text-[#1668c9]">
                    {option.city}
                  </span>
                  <span className="block text-xs text-[#8a97a8]">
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
        <p className={labelClass}>Driver Option :</p>
        <div
          role="radiogroup"
          aria-label="Driver option"
          className="mt-2 flex min-h-14 flex-wrap items-center justify-center gap-x-5 gap-y-1 rounded-xl border border-[#d9ddf3] bg-[#edeffc] px-4"
        >
          {(
            [
              ["with", "With Driver"],
              ["self", "Self-drive"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-1.5 text-sm font-bold text-[#112038]"
            >
              <input
                type="radio"
                name="heroDriverOption"
                checked={driver === value}
                onChange={() => setDriver(value)}
                className="h-4 w-4 accent-[#112038]"
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      {/* Start date & time */}
      <div className="sm:col-span-3">
        <p className={labelClass}>Start Date &amp; Time of Use :</p>
        <div className={`${fieldClass} mt-2 bg-white`}>
          <span aria-hidden>📅</span>
          <input
            type="date"
            value={from}
            min={minDate || undefined}
            onChange={(event) => {
              setFrom(event.target.value);
              if (to && to < event.target.value) setTo(event.target.value);
            }}
            aria-label="Start date of use"
            className="min-w-0 flex-1 bg-transparent py-3 text-[15px] font-bold text-[#112038] outline-none"
          />
          <span aria-hidden className="h-6 w-px bg-[#e4e9f0]" />
          <select
            value={ft}
            onChange={(event) => setFt(event.target.value)}
            aria-label="Pickup time"
            className="cursor-pointer bg-transparent py-3 pl-2 text-[15px] font-bold text-[#112038] outline-none"
          >
            {RENTAL_TIME_OPTIONS.map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </div>
      </div>

      {/* End date & time */}
      <div className="sm:col-span-3">
        <p className={labelClass}>End Date &amp; Time of Use :</p>
        <div className={`${fieldClass} mt-2 bg-white`}>
          <span aria-hidden>📅</span>
          <input
            type="date"
            value={to}
            min={from || minDate || undefined}
            onChange={(event) => setTo(event.target.value)}
            aria-label="End date of use"
            className="min-w-0 flex-1 bg-transparent py-3 text-[15px] font-bold text-[#112038] outline-none"
          />
          <span aria-hidden className="h-6 w-px bg-[#e4e9f0]" />
          <select
            value={rt}
            onChange={(event) => setRt(event.target.value)}
            aria-label="Return time"
            className="cursor-pointer bg-transparent py-3 pl-2 text-[15px] font-bold text-[#112038] outline-none"
          >
            {RENTAL_TIME_OPTIONS.map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex justify-end sm:col-span-6">
        <button
          type="submit"
          className="cursor-pointer rounded-xl bg-orange-500 px-8 py-3.5 text-sm font-bold tracking-wide text-white shadow-[0_10px_26px_#e0863a66] transition hover:bg-orange-600"
        >
          🔍 SEARCH CAR RENTAL
        </button>
      </div>
    </form>
  );
}
