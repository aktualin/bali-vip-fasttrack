import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Plane, type LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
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
  /** Admin-uploaded photo; the card falls back to an icon tile without it. */
  imageUrl: string | null;
}

export function ProductCard({
  product,
  href,
  icon: Icon = Plane,
}: {
  product: ProductCardDTO;
  /** Optional override, e.g. to carry search params through to the product. */
  href?: string;
  /** Leading visual — the card shows an icon tile instead of a photo. */
  icon?: LucideIcon;
}) {
  return (
    <Card className="group h-full gap-0 overflow-hidden py-0 transition-[border-color,box-shadow] hover:border-foreground/25 hover:shadow-md">
      <Link
        href={href ?? `/airport/${product.slug}`}
        className="flex h-full flex-col"
      >
        <div className="relative h-40 w-full overflow-hidden bg-muted">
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
            <div className="flex h-full items-center justify-center text-muted-foreground/50">
              <Icon className="size-12" />
            </div>
          )}
          {product.badge && (
            <Badge className="absolute left-3 top-3 rounded-full text-[10px] uppercase tracking-wider">
              {product.badge}
            </Badge>
          )}
        </div>

        <div className="flex flex-1 flex-col p-4">
          {product.airportCode && (
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {product.airportCode}
              {product.airportCity ? ` · ${product.airportCity}` : ""}
            </p>
          )}
          <h3 className="mt-1 font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">
            {product.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-muted-foreground">
            {product.shortDescription}
          </p>
          <div className="mt-4 flex items-end justify-between border-t pt-3">
            <div>
              <p className="text-[11px] text-muted-foreground">Starting from</p>
              <p className="text-lg font-semibold">
                {product.priceFromUsd > 0
                  ? formatUsd(product.priceFromUsd)
                  : "Price unavailable"}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold">
              View
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
}
