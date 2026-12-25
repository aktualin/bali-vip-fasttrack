import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  CalendarDays,
  Check,
  Info,
  MapPin,
  ShieldCheck,
} from "lucide-react";

import { TourBookingPanel } from "@/components/site/tour/tour-booking-panel";
import { RichText } from "@/components/site/rich-text";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
        <main className="mx-auto max-w-[1232px] px-4 py-16 text-center text-muted-foreground">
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
    <main className="mx-auto max-w-[1232px] px-4 py-8 text-foreground sm:px-6 lg:px-7">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <span className="mx-2">›</span>
        <Link href="/tour-package" className="hover:text-foreground">
          Tour Package
        </Link>
        <span className="mx-2">›</span>
        <Link
          href={`/tour-package?loc=${encodeURIComponent(tour.destination)}`}
          className="hover:text-foreground"
        >
          {tour.destination}
        </Link>
        <span className="mx-2">›</span>
        <span className="font-medium text-foreground">{tour.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <Gallery tour={tour} />

          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {tour.destination}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-balance">
              {tour.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge
                variant="secondary"
                className="gap-1.5 rounded-full py-1 font-medium tabular-nums"
              >
                <CalendarDays className="size-3.5" aria-hidden />
                {tour.durationDays}D
                {tour.nights ? ` · ${tour.nights}N` : ""}
              </Badge>
              <Badge
                variant="secondary"
                className="gap-1.5 rounded-full py-1 font-medium"
              >
                <MapPin className="size-3.5" aria-hidden />
                {tour.destination}
              </Badge>
              {tour.packageTag && (
                <Badge
                  title="All-inclusive package: tickets, transport and listed services are covered."
                  className="rounded-full bg-emerald-100 py-1 text-emerald-700"
                >
                  {tour.packageTag} PACKAGE
                </Badge>
              )}
            </div>
            <RichText
              value={tour.description}
              className="mt-4 text-sm leading-relaxed text-muted-foreground"
            />
          </div>

          {tour.highlights.length > 0 && (
            <Card className="mt-8 gap-0 py-0">
              <CardHeader className="flex-row items-center gap-2 border-b py-3.5">
                <span
                  className="grid size-6 place-items-center rounded-md bg-amber-100 text-amber-700"
                  aria-hidden
                >
                  <Info className="size-3.5" />
                </span>
                <CardTitle className="text-sm font-semibold">
                  Highlights
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pt-3 pb-4">
                <ul className="grid gap-2 sm:grid-cols-2">
                  {tour.highlights.map((line) => (
                    <li
                      key={line}
                      className="flex gap-2 rounded-lg bg-muted px-3 py-2 text-sm"
                    >
                      <span
                        className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"
                        aria-hidden
                      />
                      {line}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <section className="mt-8">
            <h2 className="text-lg font-semibold tracking-tight">Itinerary</h2>
            {/* Multi-day itineraries collapse per day so guests can jump to
                the day they care about (ui/accordion replaces the old
                native <details> blocks). */}
            <Accordion
              type="single"
              collapsible
              defaultValue={
                multiDay && days[0] !== undefined ? `day-${days[0]}` : "itinerary"
              }
              className="mt-3 rounded-xl bg-card px-4 ring-1 ring-foreground/10"
            >
              {multiDay ? (
                days.map((day) => (
                  <AccordionItem key={day} value={`day-${day}`}>
                    <AccordionTrigger className="text-sm font-semibold">
                      Day {day}
                    </AccordionTrigger>
                    <AccordionContent>
                      <StopList tour={tour} day={day} />
                    </AccordionContent>
                  </AccordionItem>
                ))
              ) : (
                <AccordionItem value="itinerary">
                  <AccordionTrigger className="text-sm font-semibold">
                    Itinerary
                  </AccordionTrigger>
                  <AccordionContent>
                    <StopList tour={tour} day={days[0] ?? 1} />
                  </AccordionContent>
                </AccordionItem>
              )}
            </Accordion>
          </section>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Card className="gap-0 py-0">
              <CardHeader className="flex-row items-center gap-2 border-b py-3.5">
                <span
                  className="grid size-6 place-items-center rounded-md bg-emerald-100 text-emerald-700"
                  aria-hidden
                >
                  <Check className="size-3.5" />
                </span>
                <CardTitle className="text-sm font-semibold">
                  Included
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pt-3 pb-4">
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {tour.inclusions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card className="gap-0 py-0">
              <CardHeader className="flex-row items-center gap-2 border-b py-3.5">
                <span
                  className="grid size-6 place-items-center rounded-md bg-red-100 text-red-700"
                  aria-hidden
                >
                  <span className="text-[11px] font-bold" aria-hidden>
                    ✕
                  </span>
                </span>
                <CardTitle className="text-sm font-semibold">
                  Not Included
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pt-3 pb-4">
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {tour.exclusions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {tour.termsAndConditions && (
            // Long legal text — genuinely better collapsed (accordion).
            <Accordion
              type="single"
              collapsible
              className="mt-3 rounded-xl bg-card px-4 ring-1 ring-foreground/10"
            >
              <AccordionItem value="terms" className="border-b-0">
                <AccordionTrigger className="text-sm font-semibold">
                  <span className="flex items-center gap-2">
                    <ShieldCheck
                      className="size-4 text-muted-foreground"
                      aria-hidden
                    />
                    Terms &amp; Conditions
                  </span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  <p>
                    By placing an order, you are deemed to accept the terms
                    &amp; conditions.
                  </p>
                  <RichText
                    value={tour.termsAndConditions}
                    className="mt-1 text-sm text-muted-foreground"
                  />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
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
        className="aspect-video w-full rounded-2xl bg-muted object-cover ring-1 ring-foreground/10"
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
              className="aspect-video w-full rounded-xl bg-muted object-cover ring-1 ring-foreground/10"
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
    <ul className="space-y-4 pb-1">
      {stops.map((stop) => (
        <li key={stop.name} className="border-l-2 border-primary/30 pl-4">
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <Check className="size-4 shrink-0 text-emerald-600" aria-hidden />
            {stop.name}
          </p>
          {stop.description && (
            <RichText
              value={stop.description}
              className="mt-1 text-sm text-muted-foreground"
            />
          )}
          {stop.tags.length > 0 && (
            <p className="mt-1.5 flex flex-wrap gap-1.5">
              {stop.tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="rounded-full font-normal text-muted-foreground"
                >
                  {tag}
                </Badge>
              ))}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
