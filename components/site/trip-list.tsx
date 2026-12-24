import Image from "next/image";
import Link from "next/link";
import { categories, type TripCategory } from "@/lib/categories";
import { getTrips } from "@/lib/catalog";
import { formatUsd } from "@/lib/format";

export async function TripList({ category }: { category: TripCategory }) {
  const products = await getTrips(category);
  const { label, path } = categories[category];
  const rental = category === "CAR_RENTAL";
  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <h1 className="text-3xl font-semibold">{label}</h1>
      {!products.length && (
        <p className="mt-5">No services available at the moment.</p>
      )}
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product, index) => (
          <Link
            key={product.id}
            href={`${path}/${product.slug}`}
            className="overflow-hidden rounded-2xl border border-ivory-200 transition hover:shadow-lg"
          >
            {product.images[0] && (
              <Image
                src={product.images[0].url}
                alt={product.images[0].alt ?? ""}
                width={480}
                height={270}
                loading={index === 0 ? "eager" : "lazy"}
                unoptimized
                className="aspect-video w-full object-cover"
              />
            )}
            <div className="p-5">
              <h2 className="text-xl font-bold">{product.name}</h2>
              <p className="mt-2 text-sm text-slate-600">
                {product.shortDescription}
              </p>
              <div className="mt-4 flex justify-between text-sm font-semibold text-blue-600">
                <span>
                  {formatUsd(product.priceAdultUsd)} /{" "}
                  {rental ? "car" : "adult"}
                </span>
                <span>See details →</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
