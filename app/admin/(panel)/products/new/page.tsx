import { Suspense } from "react";

import { AdminPageHeader } from "@/components/admin/page-header";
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
  minAdvanceHours: "3",
  shortDescription: "",
  description: "",
  inclusions: "",
  exclusions: "",
  importantInfo: "",
  isActive: true,
  isFeatured: false,
  sortOrder: "0",
};

export default function NewProductPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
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

  // Images / tour / car / add-on managers need a persisted product — after
  // creation saveProduct redirects to /admin/products/{id}#addons.
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="New product"
        description="Images, packages and add-ons unlock after the first save."
      />
      <ProductForm airports={airports} values={EMPTY_VALUES} />
    </div>
  );
}
