import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BookingPanel } from "@/components/site/booking-panel";
import { getProductBySlug } from "@/lib/catalog";
import { humanizeEnum } from "@/lib/format";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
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
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export default function ProductPage(props: Props) {
  // params + searchParams are request data → render behind Suspense
  // (cacheComponents). The product query itself is `use cache`-scoped.
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function ProductContent({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const dateParam = str(sp.date);
  const image = product.images[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <nav className="text-xs text-zinc-400" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-sky-600">
          Home
        </Link>
        <span className="px-1">/</span>
        <Link href="/cari/airport-service" className="hover:text-sky-600">
          Airport Service
        </Link>
        <span className="px-1">/</span>
        <span className="text-zinc-600">{product.name}</span>
      </nav>

      {/* Hero */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            {product.badge && (
              <span className="rounded-full bg-sky-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                {product.badge}
              </span>
            )}
            {product.serviceType && (
              <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-600">
                {humanizeEnum(product.serviceType)}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950">
            {product.name}
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            <span className="font-semibold text-zinc-700">
              {product.airport?.code}
            </span>{" "}
            — {product.locationLabel}
          </p>
          <p className="mt-1 text-xs font-medium text-amber-600">
            Book {product.minAdvanceHours} hours ahead
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          {image && (
            <div className="relative h-64 w-full overflow-hidden rounded-2xl bg-sky-100 sm:h-80">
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

          <section className="mt-8">
            <h2 className="text-lg font-bold text-zinc-950">Overview</h2>
            <div className="mt-3 space-y-3 text-sm leading-7 text-zinc-600">
              {product.description.split("\n\n").map((paragraph) => (
                <p key={paragraph.slice(0, 40)}>{paragraph}</p>
              ))}
            </div>
          </section>

          {product.importantInfo.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-bold text-zinc-950">
                Important Information
              </h2>
              <ul className="mt-3 space-y-2">
                {product.importantInfo.map((info) => (
                  <li
                    key={info}
                    className="flex gap-2 text-sm leading-6 text-zinc-600"
                  >
                    <span className="mt-0.5 text-sky-600" aria-hidden>
                      •
                    </span>
                    {info}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-8 grid gap-5 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-700">
                Included
              </h2>
              <ul className="mt-3 space-y-2">
                {product.inclusions.map((item) => (
                  <li
                    key={item}
                    className="flex gap-2 text-sm leading-6 text-zinc-700"
                  >
                    <span className="text-emerald-600" aria-hidden>
                      ✓
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-red-100 bg-red-50/60 p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-red-700">
                Not Included
              </h2>
              <ul className="mt-3 space-y-2">
                {product.exclusions.map((item) => (
                  <li
                    key={item}
                    className="flex gap-2 text-sm leading-6 text-zinc-700"
                  >
                    <span className="text-red-500" aria-hidden>
                      ✕
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <BookingPanel
          productId={product.id}
          priceAdultUsd={Number(product.priceAdultUsd)}
          priceChildUsd={Number(product.priceChildUsd)}
          priceInfantUsd={Number(product.priceInfantUsd)}
          minAdvanceHours={product.minAdvanceHours}
          defaults={{
            date: dateParam,
            adults: int(sp.adults, 1),
            children: int(sp.children, 0),
            infants: int(sp.infants, 0),
          }}
        />
      </div>
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-4 py-8 sm:px-6">
      <div className="h-4 w-64 rounded bg-zinc-100" />
      <div className="mt-4 h-9 w-96 max-w-full rounded bg-zinc-100" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="h-80 rounded-2xl bg-zinc-100" />
        <div className="h-96 rounded-2xl bg-zinc-100" />
      </div>
    </div>
  );
}
