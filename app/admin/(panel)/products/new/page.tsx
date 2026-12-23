import { Suspense } from "react";

import {
  ProductForm,
  type ProductFormValues,
} from "@/components/admin/product-form";
import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

const EMPTY_VALUES: ProductFormValues = {
  name: "",
  slug: "",
  category: "AIRPORT_SERVICE",
  serviceType: "",
  badge: "",
  airportId: "",
  locationLabel: "",
  country: "Indonesia",
  priceAdultUsd: "",
  priceChildUsd: "0",
  priceInfantUsd: "0",
  minAdvanceHours: "36",
  shortDescription: "",
  description: "",
  inclusions: "",
  exclusions: "",
  importantInfo: "",
  images: "",
  isActive: true,
  isFeatured: false,
  sortOrder: "0",
};

export default function NewProductPage() {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
      <NewProductForm />
    </Suspense>
  );
}

async function NewProductForm() {
  await requireAdmin();
  const airports = await prisma.airport.findMany({
    orderBy: { code: "asc" },
    select: { id: true, code: true, city: true },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        New product
      </h1>
      <ProductForm airports={airports} values={EMPTY_VALUES} />
    </div>
  );
}
