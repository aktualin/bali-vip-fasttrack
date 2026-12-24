"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { Prisma } from "@/lib/generated/prisma/client";
import { requireAdmin } from "@/lib/auth-guard";
import { TAG_PRODUCTS } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { serviceScope, serviceTypes } from "@/lib/service-scope";

export interface ProductFormState {
  error: string | null;
}

const productSchema = z.object({
  name: z.string().trim().min(3, "Name is too short").max(140),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers and dashes",
    )
    .max(160)
    .optional()
    .or(z.literal("")),
  category: z.enum([
    "AIRPORT_SERVICE",
    "CAR_RENTAL",
    "TOUR_PACKAGE",
    "ACTIVITY",
  ]),
  serviceType: z.enum(serviceTypes).optional(),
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
function imageRows(
  value: string,
): { url: string; alt: string | null; order: number }[] {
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

  const parsed = productSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;

  const slug = data.slug || slugify(data.name);
  const airport = data.category === "AIRPORT_SERVICE";
  if (airport && !data.serviceType)
    return { error: "Choose an airport service type." };
  const duplicate = await prisma.product.findUnique({ where: { slug } });
  if (duplicate && duplicate.id !== id) {
    return { error: `Slug "${slug}" is already used by another product.` };
  }

  const productData = {
    slug,
    category: data.category,
    serviceType: airport ? data.serviceType : null,
    name: data.name,
    badge: data.badge || null,
    airportId: airport ? data.airportId || null : null,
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
    // The category determines booking rules and how the base rate is applied.
    const current = await prisma.product.findUnique({
      where: { id, ...serviceScope },
      select: {
        category: true,
        slug: true,
        _count: { select: { bookings: true } },
      },
    });
    if (!current) return { error: "Product not found." };
    if (current.category !== data.category && current._count.bookings > 0) {
      return {
        error: "A product with bookings must keep its original category.",
      };
    }
    await prisma.$transaction([
      prisma.product.update({
        where: { id, ...serviceScope },
        data: productData,
      }),
      prisma.productImage.deleteMany({ where: { productId: id } }),
      prisma.productImage.createMany({
        data: images.map((image) => ({ ...image, productId: id })),
      }),
    ]);
    updateTag(TAG_PRODUCTS);
    updateTag(`product:${slug}`);
    if (current.slug !== slug) updateTag(`product:${current.slug}`);
    refresh();
    return { error: null };
  }

  let created;
  try {
    created = await prisma.product.create({
      select: { id: true },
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
  updateTag(`product:${slug}`);
  redirect(`/admin/products/${created.id}#addons`);
}

const addonSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(120),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  priceUsd: z.coerce.number().min(0).max(100000),
  pricing: z.enum(["PER_BOOKING", "PER_PERSON"]),
  groupName: z.string().trim().max(80).optional().or(z.literal("")),
  minQuantity: z.coerce.number().int().min(1).max(99),
  selectMode: z.enum(["MULTIPLE", "SINGLE"]),
  maxQuantity: z.coerce.number().int().min(1).max(99),
  sortOrder: z.coerce.number().int().min(0).max(9999),
});

export interface AddonFormState {
  error: string | null;
}

/** Create or update a priced add-on on a product (addonId undefined = new). */
export async function saveAddon(
  productId: string,
  addonId: string | undefined,
  _prevState: AddonFormState,
  formData: FormData,
): Promise<AddonFormState> {
  await requireAdmin();

  const product = await prisma.product.findUnique({
    where: { id: productId, ...serviceScope },
    select: { id: true, slug: true },
  });
  if (!product) return { error: "Product not found." };

  const parsed = addonSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;
  if (data.minQuantity > data.maxQuantity) {
    return { error: "Minimum quantity cannot exceed maximum quantity." };
  }
  const addonData = {
    productId: product.id,
    name: data.name,
    description: data.description || null,
    priceUsd: data.priceUsd,
    pricing: data.pricing,
    groupName: data.groupName || null,
    minQuantity: data.minQuantity,
    maxQuantity: data.maxQuantity,
    sortOrder: data.sortOrder,
    isActive: formData.get("isActive") === "on",
  };

  await prisma.$transaction(async (tx) => {
    if (data.groupName) {
      const group = { productId, name: data.groupName };
      await tx.addonGroup.upsert({
        where: { productId_name: group },
        create: { ...group, selectMode: data.selectMode },
        update: addonId ? { selectMode: data.selectMode } : {},
      });
    }
    if (addonId) {
      await tx.serviceAddon.update({
        where: { id: addonId, productId },
        data: addonData,
      });
    } else {
      await tx.serviceAddon.create({ data: addonData });
    }
  });
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
  refresh();
  return { error: null };
}

export async function deleteAddon(
  addonId: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const addon = await prisma.serviceAddon.findUnique({
    where: { id: addonId },
    include: { product: { select: { slug: true } } },
  });
  if (!addon) return { error: "Add-on not found." };
  // Bookings keep a snapshot (BookingAddon), so deleting is safe: historic
  // rows keep name/price via onDelete: SetNull.
  await prisma.serviceAddon.delete({ where: { id: addonId } });
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${addon.product.slug}`);
  refresh();
  return { error: null };
}

export async function toggleProductActive(id: string): Promise<void> {
  await requireAdmin();
  const product = await prisma.product.findUnique({
    where: { id, ...serviceScope },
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

export async function deleteProduct(
  id: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const bookingCount = await prisma.booking.count({ where: { productId: id } });
  if (bookingCount > 0) {
    return {
      error:
        "This product has bookings and cannot be deleted. Deactivate it instead.",
    };
  }
  const product = await prisma.product.delete({
    where: { id },
    select: { slug: true },
  });
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
  refresh();
  return { error: null };
}
