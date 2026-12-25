import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { TourBookingPanel } from "@/components/site/tour/tour-booking-panel";
import { RichText } from "@/components/site/rich-text";
import { getTourBySlug, type TourDetailDto } from "@/lib/tour-catalog";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug } = await props.params;
  const tour = await getTourBySlug(slug);
  if (!tour) return { title: "Tour not found" };
  return { title: `${tour.name} — Tour Package`, description: tour.shortDescription };
}

export default function TourDetailPage(props: Props) {
  // cacheComponents: `params` is runtime data — the reading subtree must sit
  // inside <Suspense> (same pattern as /booking/[code]).
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-[1232px] px-4 py-16 text-center text-slate-500">
          Loading tour…
        </main>
      }
    >
      <TourDetail params={props.params} />
    </Suspense>
  );
}

async function TourDetail({ params }: Props) {
  const { slug } = await params;
  const tour = await getTourBySlug(slug);
  if (!tour) notFound();

  const days = Array.from(new Set(tour.stops.map((stop) => stop.day))).sort(
    (a, b) => a - b,
  );
  const multiDay = days.length > 1;

  return (
    <main className="mx-auto max-w-[1232px] px-4 py-8 font-sans text-navy-900 sm:px-6 lg:px-7">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
        <Link href="/" className="hover:text-blue-600">
          Home
        </Link>
        <span className="mx-2">›</span>
        <Link href="/tour-package" className="hover:text-blue-600">
          Tour Package
        </Link>
        <span className="mx-2">›</span>
        <Link
          href={`/tour-package?loc=${encodeURIComponent(tour.destination)}`}
          className="hover:text-blue-600"
        >
          {tour.destination}
        </Link>
        <span className="mx-2">›</span>
        <span className="font-medium text-navy-900">{tour.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div>
          <Gallery tour={tour} />

          <div className="mt-6">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
              {tour.destination}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold">{tour.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <span className="font-semibold">
                {tour.durationDays}D
                {tour.nights ? ` · ${tour.nights}N` : ""} · {tour.destination}
              </span>
              {tour.packageTag && (
                <span
                  title="All-inclusive package: tickets, transport and listed services are covered."
                  className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
                >
                  {tour.packageTag} PACKAGE
                </span>
              )}
              <span>🗓️ {tour.durationDays} day{tour.durationDays > 1 ? "s" : ""}</span>
              <span>🏙️ {tour.destination}</span>
            </div>
            <RichText
              value={tour.description}
              className="mt-4 leading-relaxed text-slate-700"
            />
          </div>

          {tour.highlights.length > 0 && (
            <section className="mt-8">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Highlights
              </h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {tour.highlights.map((line) => (
                  <li key={line} className="rounded-lg bg-ivory-50 px-3 py-2 text-sm">
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-8">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              Itinerary
            </h2>
            <div className="mt-3 space-y-3">
              {multiDay
                ? days.map((day, index) => (
                    <details
                      key={day}
                      open={index === 0}
                      className="rounded-xl border border-ivory-200 bg-white px-4 py-3"
                    >
                      <summary className="cursor-pointer font-semibold">
                        Day {day}
                      </summary>
                      <StopList tour={tour} day={day} />
                    </details>
                  ))
                : (
                  <details open className="rounded-xl border border-ivory-200 bg-white px-4 py-3">
                    <summary className="cursor-pointer font-semibold">Itinerary</summary>
                    <StopList tour={tour} day={days[0] ?? 1} />
                  </details>
                )}
            </div>
          </section>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <details className="rounded-xl border border-ivory-200 bg-white px-4 py-3">
              <summary className="cursor-pointer font-semibold">✅ Included</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                {tour.inclusions.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
            <details className="rounded-xl border border-ivory-200 bg-white px-4 py-3">
              <summary className="cursor-pointer font-semibold">❌ Not Included</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                {tour.exclusions.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
          </div>

          {tour.termsAndConditions && (
            <details className="mt-3 rounded-xl border border-ivory-200 bg-white px-4 py-3">
              <summary className="cursor-pointer font-semibold">
                🛡️ Terms &amp; Conditions
              </summary>
              <p className="mt-2 text-sm text-slate-600">
                By placing an order, you are deemed to accept the terms &amp;
                conditions.
              </p>
              <RichText
                value={tour.termsAndConditions}
                className="mt-1 text-sm text-slate-600"
              />
            </details>
          )}
        </div>

        <TourBookingPanel
          productId={tour.id}
          priceAdultUsd={tour.priceAdultUsd}
          priceChildUsd={tour.priceChildUsd}
          tiers={tour.tiers}
          minAdvanceHours={tour.minAdvanceHours}
        />
      </div>
    </main>
  );
}

function Gallery({ tour }: { tour: TourDetailDto }) {
  const [first, ...rest] = tour.images;
  if (!first) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
      <Image
        src={first.url}
        alt={first.alt ?? tour.name}
        width={800}
        height={500}
        priority
        unoptimized
        className="aspect-video w-full rounded-2xl object-cover"
      />
      {rest.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-1">
          {rest.slice(0, 3).map((image) => (
            <Image
              key={image.url}
              src={image.url}
              alt={image.alt ?? tour.name}
              width={400}
              height={250}
              unoptimized
              className="aspect-video w-full rounded-xl object-cover"
            />
          ))}
        </div>
      )}
    </div>
  );
}

function StopList({ tour, day }: { tour: TourDetailDto; day: number }) {
  const stops = tour.stops.filter((stop) => stop.day === day);
  return (
    <ul className="mt-3 space-y-4">
      {stops.map((stop) => (
        <li key={stop.name} className="border-l-2 border-emerald-200 pl-4">
          <p className="font-medium">✓ {stop.name}</p>
          {stop.description && (
            <RichText value={stop.description} className="mt-1 text-sm text-slate-600" />
          )}
          {stop.tags.length > 0 && (
            <p className="mt-1 flex flex-wrap gap-2">
              {stop.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700"
                >
                  {tag === "Admission Ticket Included" ? "🎟️ " : tag === "Hotel" ? "🏨 " : tag === "Boat" ? "🛥️ " : ""}
                  {tag}
                </span>
              ))}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
