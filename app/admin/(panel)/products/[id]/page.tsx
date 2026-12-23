import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  ProductForm,
  type ProductFormValues,
} from "@/components/admin/product-form";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminProduct } from "@/lib/admin-data";
import { prisma } from "@/lib/prisma";

interface Props {
  params: Promise<{ id: string }>;
}

export default function EditProductPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
      <EditProductForm params={props.params} />
    </Suspense>
  );
}

async function EditProductForm({ params }: Props) {
  await requireAdmin();
  const { id } = await params;

  const [product, airports] = await Promise.all([
    getAdminProduct(id),
    prisma.airport.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true, city: true },
    }),
  ]);
  if (!product) notFound();

  const values: ProductFormValues = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    category: product.category,
    serviceType: product.serviceType ?? "",
    badge: product.badge ?? "",
    airportId: product.airportId ?? "",
    locationLabel: product.locationLabel,
    country: product.country,
    priceAdultUsd: String(product.priceAdultUsd),
    priceChildUsd: String(product.priceChildUsd),
    priceInfantUsd: String(product.priceInfantUsd),
    minAdvanceHours: String(product.minAdvanceHours),
    shortDescription: product.shortDescription,
    description: product.description,
    inclusions: product.inclusions.join("\n"),
    exclusions: product.exclusions.join("\n"),
    importantInfo: product.importantInfo.join("\n"),
    images: product.images
      .map((image) => (image.alt ? `${image.url}|${image.alt}` : image.url))
      .join("\n"),
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    sortOrder: String(product.sortOrder),
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        Edit product
      </h1>
      <ProductForm airports={airports} values={values} />
    </div>
  );
}
