"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { passengerSummary } from "@/components/site/passenger-counter";
import { searchPackages, services, type Package } from "@/lib/bali-services";

function ServiceCard({
  items,
  search = "",
}: {
  items: Package[];
  search: string;
}) {
  const service = items[0].service;
  const id = service.href.split("#")[1];
  return (
    <article
      id={id}
      className="flex scroll-mt-32 flex-col overflow-hidden rounded-2xl border border-ivory-200 bg-white shadow-[0_6px_24px_#071b3309]"
    >
      <div className="relative h-44">
        <Image
          src={`/images/home/${service.photo}.webp`}
          alt=""
          fill
          sizes="(min-width:768px) 360px, 100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-t from-navy-950/80 via-transparent" />
        <h3 className="absolute bottom-4 left-6 font-display text-3xl font-semibold text-white">
          {service.label}
        </h3>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="text-sm font-semibold text-blue-700">{service.tag}</p>
        <p className="mt-3 mb-5 text-[15px] leading-6 text-slate-600">
          {service.description}
        </p>
        {items.map((item) => (
          <Link
            key={item.option.name}
            href={`/airport/${item.option.slug}${search}`}
            className="group flex cursor-pointer items-center justify-between border-t border-ivory-200 py-3 text-left text-sm font-semibold hover:text-blue-700"
          >
            {item.option.label}
            <span
              aria-hidden
              className="text-lg text-blue-700 transition group-hover:translate-x-1"
            >
              →
            </span>
          </Link>
        ))}
      </div>
    </article>
  );
}

export function BaliServices() {
  const params = useSearchParams();
  const query = params.get("q") || "";
  const matches = searchPackages(query);
  const date = params.get("date") || "";
  const count = (key: string, min = 0) => {
    const n = Number(params.get(key));
    return Number.isInteger(n) && n >= min && n <= 20 ? n : min;
  };
  const counts = {
    adults: count("adults", 1),
    children: count("children"),
    infants: count("infants"),
  };
  const passengers = passengerSummary(counts);
  const selection = new URLSearchParams();
  if (date) selection.set("date", date);
  for (const [key, value] of Object.entries(counts))
    selection.set(key, String(value));
  const search = "?" + selection.toString();
  const trip = [
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date)
      ? date.replace("T", " ") + " (Bali time)"
      : "",
    params.has("adults") ? passengers : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      id="services"
      className="mx-auto max-w-6xl scroll-mt-28 px-5 py-12 sm:px-6"
    >
      <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        Choose your airport service
      </h2>
      {trip && <p className="mt-3 font-semibold">Bali (DPS) · {trip}</p>}
      {query && (
        <p className="mt-3 break-words">
          {matches.length ? "Results" : "No matches"} for “{query}” ·{" "}
          <Link href="/cari/airport-service" className="underline">
            All services
          </Link>
        </p>
      )}
      {matches.length > 0 && (
        <p className="mt-3 text-slate-600">
          Select an option to see what’s included and book online.
        </p>
      )}
      <div className="mt-7 grid gap-5 md:grid-cols-3">
        {services.map((service) => {
          const items = matches.filter((item) => item.service === service);
          return items.length ? (
            <ServiceCard key={service.href} items={items} search={search} />
          ) : null;
        })}
      </div>
    </section>
  );
}
