"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";

import { Prisma } from "@/lib/generated/prisma/client";
import { requireAdmin } from "@/lib/auth-guard";
import { TAG_PRODUCTS } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

export interface ProductFormState {
  error: string | null;
}

const productSchema = z.object({
  name: z.string().trim().min(3, "Name is too short").max(140),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes")
    .max(160)
    .optional()
    .or(z.literal("")),
  category: z.enum(["AIRPORT_SERVICE", "CAR_RENTAL", "TOUR_PACKAGE", "ACTIVITY"]),
  serviceType: z
    .enum(["FAST_TRACK", "MEET_GREET", "LOUNGE", "TRANSFER", "EVOA", "BUNDLE"])
    .optional()
    .or(z.literal("")),
  badge: z.string().trim().max(40).optional().or(z.literal("")),
  airportId: z.string().trim().optional().or(z.literal("")),
  locationLabel: z.string().trim().min(3).max(200),
  country: z.string().trim().min(2).max(80),
  priceAdultUsd: z.coerce.number().positive().max(100000),
  priceChildUsd: z.coerce.number().min(0).max(100000),
  priceInfantUsd: z.coerce.number().min(0).max(100000),
  minAdvanceHours: z.coerce.number().int().min(0).max(720),
  shortDescription: z.string().trim().min(10).max(300),
  description: z.string().trim().min(20),
  inclusions: z.string(),
  exclusions: z.string(),
  importantInfo: z.string(),
  images: z.string(),
  sortOrder: z.coerce.number().int().min(0).max(9999),
});

/** "one item per line" textarea → clean string[] */
function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** "url|alt" per line → image rows */
function imageRows(value: string): { url: string; alt: string | null; order: number }[] {
  return lines(value).map((line, order) => {
    const [url, alt] = line.split("|").map((part) => part.trim());
    return { url, alt: alt || null, order };
  });
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 140);
}

/** Create or update a product (id undefined = create). */
export async function saveProduct(
  id: string | undefined,
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireAdmin();

  const parsed = productSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;

  const slug = data.slug || slugify(data.name);
  const duplicate = await prisma.product.findUnique({ where: { slug } });
  if (duplicate && duplicate.id !== id) {
    return { error: `Slug "${slug}" is already used by another product.` };
  }

  const productData = {
    slug,
    category: data.category,
    serviceType: data.serviceType || null,
    name: data.name,
    badge: data.badge || null,
    airportId: data.airportId || null,
    locationLabel: data.locationLabel,
    country: data.country,
    priceAdultUsd: data.priceAdultUsd,
    priceChildUsd: data.priceChildUsd,
    priceInfantUsd: data.priceInfantUsd,
    minAdvanceHours: data.minAdvanceHours,
    shortDescription: data.shortDescription,
    description: data.description,
    inclusions: lines(data.inclusions),
    exclusions: lines(data.exclusions),
    importantInfo: lines(data.importantInfo),
    isActive: formData.get("isActive") === "on",
    isFeatured: formData.get("isFeatured") === "on",
    sortOrder: data.sortOrder,
  };
  const images = imageRows(data.images);

  if (id) {
    await prisma.$transaction([
      prisma.product.update({ where: { id }, data: productData }),
      prisma.productImage.deleteMany({ where: { productId: id } }),
      prisma.productImage.createMany({
        data: images.map((image) => ({ ...image, productId: id })),
      }),
    ]);
    updateTag(TAG_PRODUCTS);
    updateTag(`product:${slug}`);
    refresh();
    return { error: null };
  }

  try {
    await prisma.product.create({
      data: { ...productData, images: { create: images } },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: `Slug "${slug}" is already taken.` };
    }
    throw error;
  }
  updateTag(TAG_PRODUCTS);
  refresh();
  return { error: null };
}

export async function toggleProductActive(id: string): Promise<void> {
  await requireAdmin();
  const product = await prisma.product.findUnique({
    where: { id },
    select: { isActive: true, slug: true },
  });
  if (!product) return;
  await prisma.product.update({
    where: { id },
    data: { isActive: !product.isActive },
  });
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
  refresh();
}

export async function deleteProduct(id: string): Promise<{ error: string | null }> {
  await requireAdmin();
  const bookingCount = await prisma.booking.count({ where: { productId: id } });
  if (bookingCount > 0) {
    return {
      error:
        "This product has bookings and cannot be deleted. Deactivate it instead.",
    };
  }
  await prisma.product.delete({ where: { id } });
  updateTag(TAG_PRODUCTS);
  refresh();
  return { error: null };
}
