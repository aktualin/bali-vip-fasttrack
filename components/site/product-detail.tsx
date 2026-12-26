import { arrivalFor } from "@/lib/arrival-services";
import { ArrivalGuide, ArrivalJourney } from "./arrival-info";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Check, MapPin, X } from "lucide-react";

import type { Category } from "@/lib/generated/prisma/enums";
import { bookingCapacity, categories } from "@/lib/categories";
import { BookingPanel } from "@/components/site/booking-panel";
import { RichText } from "@/components/site/rich-text";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getProductBySlug } from "@/lib/catalog";

export interface ProductProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function productMetadata(
  { params }: ProductProps,
  category: Category,
): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug, category);
  if (!product) return { title: "Service not found" };
  return {
    title: product.name,
    description: product.shortDescription,
  };
}

function str(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function int(value: string | string[] | undefined, fallback: number): number {
  const parsed = Number.parseInt(str(value), 10);
  return Number.isInteger(parsed) && parsed >= fallback && parsed <= 50
    ? parsed
    : fallback;
}

export function ProductDetail(props: ProductProps & { category: Category }) {
  // params + searchParams are request data → render behind Suspense
  // (cacheComponents). The product query itself is `use cache`-scoped.
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent {...props} />
    </Suspense>
  );
}

async function ProductContent({
  params,
  searchParams,
  category,
}: ProductProps & { category: Category }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const product = await getProductBySlug(slug, category);
  if (!product) notFound();

  const { directory, label } = categories[category];
  const date = str(sp.date);
  const time = str(sp.time);
  const dateParam =
    /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time)
      ? `${date}T${time}`
      : date;
  const arrival = arrivalFor(slug);
  const image = product.images[0];

  return (
    <div className="mx-auto max-w-[1232px] px-4 py-8 sm:px-6 lg:px-7">
      <nav className="text-xs text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <span className="px-1">/</span>
        <Link href={directory} className="hover:text-foreground">
          {label}
        </Link>
        <span className="px-1">/</span>
        <span className="text-foreground/70">{product.name}</span>
      </nav>

      {/* Hero */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {product.badge && (
              <Badge className="rounded-full text-[10px] uppercase tracking-wider">
                {product.badge}
              </Badge>
            )}
            {product.airport?.code && (
              <Badge variant="secondary" className="rounded-full font-mono">
                {product.airport.code}
              </Badge>
            )}
            <Badge
              variant="outline"
              className="gap-1 rounded-full font-normal text-muted-foreground"
            >
              <MapPin className="size-3" aria-hidden />
              {product.locationLabel}
            </Badge>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            {product.name}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {product.shortDescription}
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:gap-8 lg:grid-cols-[1fr_380px]">
        <div className="contents lg:block lg:min-w-0">
          {image && (
            <div className="relative h-44 w-full overflow-hidden rounded-2xl bg-muted ring-1 ring-foreground/10 sm:h-80">
              <Image
                src={image.url}
                alt={image.alt ?? product.name}
                fill
                unoptimized
                sizes="(max-width: 1024px) 100vw, 640px"
                className="object-cover"
                priority
              />
            </div>
          )}

          {arrival && product.images.length > 1 && (
            <div className="mt-3 flex gap-3 overflow-x-auto max-lg:order-3">
              {product.images.slice(1).map((photo) => (
                <a
                  key={photo.id}
                  href={photo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Image
                    src={photo.url}
                    alt={photo.alt ?? product.name}
                    width={180}
                    height={120}
                    unoptimized
                    className="h-28 w-44 max-w-none rounded-xl object-cover"
                  />
                </a>
              ))}
            </div>
          )}
          <section className="max-lg:order-3 lg:mt-8">
            <h2 className="text-lg font-semibold tracking-tight">Overview</h2>
            <div className="mt-3 text-sm leading-7 text-muted-foreground">
              <RichText value={product.description} />
            </div>
          </section>

          {arrival && <ArrivalJourney service={arrival} />}
          {product.importantInfo.length > 0 && (
            <section className="max-lg:order-3 lg:mt-8">
              <h2 className="text-lg font-semibold tracking-tight">
                {arrival
                  ? "Important Arrival Information"
                  : "Important Information"}
              </h2>
              <Card className="mt-3 gap-0 py-0">
                <CardContent className="p-0">
                  <ul className="divide-y text-sm">
                    {product.importantInfo.map((info) => (
                      <li
                        key={info}
                        className="flex gap-2.5 px-4 py-2.5 leading-6 text-muted-foreground"
                      >
                        <span
                          className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/30"
                          aria-hidden
                        />
                        {info}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </section>
          )}

          <section className="max-lg:order-3 lg:mt-8 grid gap-5 sm:grid-cols-2">
            {product.inclusions.length > 0 && (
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
                  <ul className="space-y-2">
                    {product.inclusions.map((item) => (
                      <li
                        key={item}
                        className="flex gap-2 text-sm leading-6 text-muted-foreground"
                      >
                        <Check
                          className="mt-1 size-3.5 shrink-0 text-emerald-600"
                          aria-hidden
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
            {product.exclusions.length > 0 && (
              <Card className="gap-0 py-0">
                <CardHeader className="flex-row items-center gap-2 border-b py-3.5">
                  <span
                    className="grid size-6 place-items-center rounded-md bg-red-100 text-red-700"
                    aria-hidden
                  >
                    <X className="size-3.5" />
                  </span>
                  <CardTitle className="text-sm font-semibold">
                    Not Included
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pt-3 pb-4">
                  <ul className="space-y-2">
                    {product.exclusions.map((item) => (
                      <li
                        key={item}
                        className="flex gap-2 text-sm leading-6 text-muted-foreground"
                      >
                        <X
                          className="mt-1 size-3.5 shrink-0 text-red-500"
                          aria-hidden
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </section>
          {arrival && <ArrivalGuide service={arrival} />}
        </div>

        {product.priceAdultUsd > 0 ? (
          <BookingPanel
            arrival={!!arrival}
            category={category}
            capacity={bookingCapacity(product)}
            testRates={product.testRates}
            productId={product.id}
            priceAdultUsd={Number(product.priceAdultUsd)}
            priceChildUsd={Number(product.priceChildUsd)}
            priceInfantUsd={Number(product.priceInfantUsd)}
            minAdvanceHours={product.minAdvanceHours}
            defaults={{
              date: dateParam,
              adults: int(sp.adults ?? sp.adult, 1),
              children: int(sp.children ?? sp.child, 0),
              infants: int(sp.infants ?? sp.infant, 0),
            }}
          />
        ) : (
          <Card className="gap-3 py-5">
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                Booking unavailable
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p>
                Rates for this service haven&rsquo;t been published yet. Please
                check back before booking.
              </p>
              <Link
                href={directory}
                className="inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline"
              >
                Browse services →
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading service"
      className="mx-auto max-w-[1232px] animate-pulse px-4 py-8 sm:px-6 lg:px-7"
    >
      <Skeleton className="h-4 w-64" />
      <Skeleton className="mt-4 h-9 w-96 max-w-full" />
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:gap-8 lg:grid-cols-[1fr_380px]">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </div>
  );
}
