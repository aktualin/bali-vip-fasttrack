import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BookingPanel } from "@/components/site/booking-panel";
import { RichText } from "@/components/site/rich-text";
import { getActivity, type ActivityParams } from "@/lib/activities";
import { formatUsd } from "@/lib/format";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<ActivityParams>;
}

export async function generateMetadata({ params }: Props) {
  const product = await getActivity((await params).slug);
  return product
    ? { title: product.name, description: product.shortDescription }
    : { title: "Activity not found" };
}

export default function ActivityPage(props: Props) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/activity" className="text-sm font-semibold text-blue-700">
        ← All activities
      </Link>
      <Suspense
        fallback={
          <p role="status" className="mt-6">
            Loading activity…
          </p>
        }
      >
        <Activity {...props} />
      </Suspense>
    </main>
  );
}

function count(value: ActivityParams[string], min = 0) {
  const n = typeof value === "string" ? Number(value) : NaN;
  return Number.isInteger(n) && n >= min && n <= 50 ? n : min;
}

async function Activity({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const product = await getActivity(slug);
  if (!product) notFound();

  const sections = [
    ["Included", product.inclusions],
    ["Not included", product.exclusions],
    ["Important information & policies", product.importantInfo],
  ] as const;
  return (
    <>
      <p className="mt-8 text-sm font-medium text-navy-600">
        {[product.badge, product.locationLabel, product.country]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
        {product.name}
      </h1>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <article className="space-y-7">
          {product.images.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {product.images.map((image, index) => (
                <Image
                  key={image.id}
                  src={image.url}
                  alt={image.alt || product.name}
                  width={960}
                  height={540}
                  unoptimized
                  loading={index ? "lazy" : "eager"}
                  className="aspect-video w-full rounded-2xl object-cover first:col-span-2"
                />
              ))}
            </div>
          )}
          <RichText
            value={product.description.trim() || product.shortDescription}
            className="leading-7 text-navy-700"
          />
          {sections.map(
            ([heading, items]) =>
              items.length > 0 && (
                <section
                  key={heading}
                  className="border-t border-ivory-200 pt-6"
                >
                  <h2 className="text-xl font-semibold">{heading}</h2>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-navy-700 marker:text-blue-600">
                    {items.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </section>
              ),
          )}
        </article>
        {product.priceAdultUsd > 0 ? (
          <div className="space-y-4">
            <p className="text-lg font-semibold">
              USD {formatUsd(product.priceAdultUsd)} / adult
            </p>
            {product.checkout && (
              <BookingPanel
                {...product.checkout}
                productId={product.id}
                priceAdultUsd={product.priceAdultUsd}
                priceChildUsd={product.priceChildUsd}
                priceInfantUsd={product.priceInfantUsd}
                minAdvanceHours={product.minAdvanceHours}
                defaults={{
                  date: typeof query.date === "string" ? query.date : undefined,
                  adults: count(query.adults, 1),
                  children: count(query.children),
                  infants: count(query.infants),
                }}
              />
            )}
          </div>
        ) : (
          <aside className="rounded-2xl bg-ivory-100 p-6">
            <h2 className="text-xl font-semibold">Price unavailable</h2>
            <p className="mt-2 text-sm">
              Rates have not been published for this activity.
            </p>
          </aside>
        )}
      </div>
    </>
  );
}
