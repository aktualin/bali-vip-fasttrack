import Image from "next/image";
import Link from "next/link";

import { formatUsd } from "@/lib/format";

/** Plain, serializable card data (Prisma Decimals mapped to number server-side). */
export interface ProductCardDTO {
  slug: string;
  name: string;
  badge: string | null;
  shortDescription: string;
  country: string;
  locationLabel: string;
  airportCode: string | null;
  airportCity: string | null;
  priceFromUsd: number;
  imageUrl: string | null;
}

export function ProductCard({
  product,
  href,
}: {
  product: ProductCardDTO;
  /** Optional override, e.g. to carry search params through to the product. */
  href?: string;
}) {
  return (
    <Link
      href={href ?? `/airport/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-sky-100 to-sky-200">
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            unoptimized
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sky-400">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-12 w-12">
              <path d="M21.5 15.5v-2l-8.5-5V3a1.5 1.5 0 0 0-3 0v5.5l-8.5 5v2l8.5-2.5v5.5L7.5 20v1.5l4-1 4 1V20l-2.5-1.5V13l8.5 2.5Z" />
            </svg>
          </div>
        )}
        {product.badge && (
          <span className="absolute left-3 top-3 rounded-full bg-sky-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
            {product.badge}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        {product.airportCode && (
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-600">
            {product.airportCode}
            {product.airportCity ? ` · ${product.airportCity}` : ""}
          </p>
        )}
        <h3 className="mt-1 font-semibold leading-snug text-zinc-950 group-hover:text-sky-700">
          {product.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-zinc-500">
          {product.shortDescription}
        </p>
        <div className="mt-4 flex items-end justify-between border-t border-zinc-100 pt-3">
          <div>
            <p className="text-[11px] text-zinc-400">Starting from</p>
            <p className="text-lg font-bold text-zinc-950">
              {formatUsd(product.priceFromUsd)}
            </p>
          </div>
          <span className="rounded-lg bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white transition group-hover:bg-sky-600">
            View
          </span>
        </div>
      </div>
    </Link>
  );
}
