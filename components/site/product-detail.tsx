import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import type { Category } from "@/lib/generated/prisma/enums";
import { bookingCapacity, categories } from "@/lib/categories";
import { BookingPanel } from "@/components/site/booking-panel";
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
  const image = product.images[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <nav className="text-xs text-slate-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-blue-600">
          Home
        </Link>
        <span className="px-1">/</span>
        <Link href={directory} className="hover:text-blue-600">
          {label}
        </Link>
        <span className="px-1">/</span>
        <span className="text-navy-900/70">{product.name}</span>
      </nav>

      {/* Hero */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            {product.badge && (
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                {product.badge}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
            {product.name}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            <span className="font-semibold text-navy-900">
              {product.airport?.code}
            </span>{" "}
            {product.airport && " — "}
            {product.locationLabel}
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:gap-8 lg:grid-cols-[1fr_380px]">
        <div className="contents lg:block lg:min-w-0">
          {image && (
            <div className="relative h-44 w-full overflow-hidden rounded-2xl border border-ivory-200 bg-ivory-100 shadow-[0_8px_28px_#071b3314] sm:h-80">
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

          <section className="max-lg:order-3 lg:mt-8">
            <h2 className="font-display text-xl font-semibold text-navy-900">
              Overview
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-7 text-navy-900/65">
              {product.description.split("\n\n").map((paragraph) => (
                <p key={paragraph.slice(0, 40)}>{paragraph}</p>
              ))}
            </div>
          </section>

          {product.importantInfo.length > 0 && (
            <section className="max-lg:order-3 lg:mt-8">
              <h2 className="font-display text-xl font-semibold text-navy-900">
                Important Information
              </h2>
              <ul className="mt-3 space-y-2">
                {product.importantInfo.map((info) => (
                  <li
                    key={info}
                    className="flex gap-2 text-sm leading-6 text-navy-900/65"
                  >
                    <span className="mt-0.5 text-blue-500" aria-hidden>
                      •
                    </span>
                    {info}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="max-lg:order-3 lg:mt-8 grid gap-5 sm:grid-cols-2">
            {product.inclusions.length > 0 && (
              <div className="rounded-2xl border border-ivory-200 bg-white p-5 shadow-[0_1px_8px_#071b330a]">
                <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-700">
                  Included
                </h2>
                <ul className="mt-3 space-y-2">
                  {product.inclusions.map((item) => (
                    <li
                      key={item}
                      className="flex gap-2 text-sm leading-6 text-navy-900/70"
                    >
                      <span className="text-emerald-600" aria-hidden>
                        ✓
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {product.exclusions.length > 0 && (
              <div className="rounded-2xl border border-ivory-200 bg-white p-5 shadow-[0_1px_8px_#071b330a]">
                <h2 className="text-sm font-bold uppercase tracking-wide text-red-700">
                  Not Included
                </h2>
                <ul className="mt-3 space-y-2">
                  {product.exclusions.map((item) => (
                    <li
                      key={item}
                      className="flex gap-2 text-sm leading-6 text-navy-900/70"
                    >
                      <span className="text-red-500" aria-hidden>
                        ✕
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        {product.priceAdultUsd > 0 ? (
          <BookingPanel
            category={category}
            addons={product.addons}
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
          <aside className="rounded-2xl border border-ivory-200 bg-white p-6">
            <h2 className="font-display text-xl font-semibold">
              Booking unavailable
            </h2>
            <p className="mt-3 text-sm text-slate-600">
              Rates for this service haven’t been published yet. Please check
              back before booking.
            </p>
            <Link
              href={directory}
              className="mt-5 inline-block text-sm font-semibold text-blue-700"
            >
              Browse services →
            </Link>
          </aside>
        )}
      </div>
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-4 py-8 sm:px-6">
      <div className="h-4 w-64 rounded bg-zinc-100" />
      <div className="mt-4 h-9 w-96 max-w-full rounded bg-zinc-100" />
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:gap-8 lg:grid-cols-[1fr_380px]">
        <div className="h-80 rounded-2xl bg-zinc-100" />
        <div className="h-96 rounded-2xl bg-zinc-100" />
      </div>
    </div>
  );
}
