import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CarEditor } from "@/components/admin/car-editor";
import { ImageManager } from "@/components/admin/image-manager";
import { AdminPageHeader } from "@/components/admin/page-header";
import {
  ProductForm,
  type ProductFormValues,
} from "@/components/admin/product-form";
import {
  ProductAddonAttach,
  type AttachedAddon,
} from "@/components/admin/product-addon-attach";
import { TourManager, type AdminTourData } from "@/components/admin/tour-manager";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminProduct, getProductAddonAttachmentData } from "@/lib/admin-data";
import { prisma } from "@/lib/prisma";

interface Props {
  params: Promise<{ id: string }>;
}

export default function EditProductPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <EditProductForm params={props.params} />
    </Suspense>
  );
}

async function EditProductForm({ params }: Props) {
  await requireAdmin();
  const { id } = await params;

  const [product, airports, attachment] = await Promise.all([
    getAdminProduct(id),
    prisma.airport.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true, city: true },
    }),
    getProductAddonAttachmentData(id),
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
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    sortOrder: String(product.sortOrder),
  };

  const attached: AttachedAddon[] = attachment.links.map((link) => ({
    masterId: link.masterId,
    priceUsd: link.priceUsd,
    sortOrder: link.sortOrder,
    master: link.master,
  }));

  // Tour extension — only TOUR_PACKAGE products get the editor. Plain DTOs:
  // Prisma Decimal (tier prices) cannot cross the RSC boundary.
  const tour: AdminTourData | null =
    product.category === "TOUR_PACKAGE"
      ? {
          info: product.tourInfo
            ? {
                destination: product.tourInfo.destination,
                durationDays: product.tourInfo.durationDays,
                nights: product.tourInfo.nights,
                packageTag: product.tourInfo.packageTag,
                highlights: product.tourInfo.highlights,
                termsAndConditions: product.tourInfo.termsAndConditions,
              }
            : null,
          stops:
            product.tourInfo?.stops.map((stop) => ({
              id: stop.id,
              day: stop.day,
              name: stop.name,
              description: stop.description,
              tags: stop.tags,
              sortOrder: stop.sortOrder,
            })) ?? [],
          tiers:
            product.tourInfo?.tiers.map((tier) => ({
              id: tier.id,
              pax: tier.pax,
              pricePerPaxUsd: Number(tier.pricePerPaxUsd),
            })) ?? [],
        }
      : null;

  // Center-canvas sections. Each manager owns its OWN server-action form, so
  // they are passed to ProductForm as `sections` (rendered in the canvas
  // column, NEVER inside the product <form> — nested <form> is invalid HTML).
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Edit product"
        description={
          <>
            {product.name}{" "}
            <span className="font-mono text-xs">/{product.slug}</span>
          </>
        }
      />
      <ProductForm
        airports={airports}
        values={values}
        sections={
          <>
            <div id="section-images">
              <ImageManager
                productId={product.id}
                images={product.images.map((image) => ({
                  id: image.id,
                  url: image.url,
                  alt: image.alt,
                }))}
              />
            </div>
            {tour && (
              <TourManager productId={product.id} tour={tour} />
            )}
            {product.category === "CAR_RENTAL" && (
              <div id="section-car">
                <CarEditor
                  productId={product.id}
                  profile={
                    product.carProfile
                      ? {
                          city: product.carProfile.city,
                          area: product.carProfile.area,
                          vehicleClass: product.carProfile.vehicleClass,
                          seats: product.carProfile.seats,
                          luggage: product.carProfile.luggage,
                          transmission: product.carProfile.transmission,
                          fuel: product.carProfile.fuel,
                          amenities: product.carProfile.amenities,
                          selfDriveAvailable: product.carProfile.selfDriveAvailable,
                        }
                      : null
                  }
                  packages={product.carPackages.map((pkg) => ({
                    id: pkg.id,
                    name: pkg.name,
                    driverOption: pkg.driverOption,
                    hoursPerDay: pkg.hoursPerDay,
                    perDayUsd: Number(pkg.perDayUsd),
                    extraHourUsd: Number(pkg.extraHourUsd),
                    isActive: pkg.isActive,
                    sortOrder: pkg.sortOrder,
                  }))}
                />
              </div>
            )}
            <div id="section-addons">
              <ProductAddonAttach
                productId={product.id}
                masters={attachment.masters}
                attached={attached}
              />
            </div>
          </>
        }
      />
    </div>
  );
}
