"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";

import { Prisma } from "@/lib/generated/prisma/client";
import { requireAdmin } from "@/lib/auth-guard";
import { TAG_PRODUCTS } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { adminScope, serviceTypes } from "@/lib/service-scope";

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
  category: z.enum(["AIRPORT_SERVICE", "CAR_RENTAL"]),
  serviceType: z.enum(serviceTypes).optional().or(z.literal("")),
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

  if (data.category === "AIRPORT_SERVICE" && !data.serviceType) {
    return { error: "serviceType: Select a service for airport products." };
  }
  if (id) {
    const existing = await prisma.product.findUnique({
      where: { id },
      select: { category: true },
    });
    if (existing && existing.category !== data.category) {
      return { error: "category: The category of an existing product cannot be changed." };
    }
  }

  const slug = data.slug || slugify(data.name);
  if (/transfer/i.test(slug) || /transfer/i.test(data.name)) {
    return { error: "Only Fast Track, Meet & Greet and Lounge are available." };
  }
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
      prisma.product.update({ where: { id, ...adminScope }, data: productData }),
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

const addonSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(120),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  priceUsd: z.coerce.number().min(0).max(100000),
  pricing: z.enum(["PER_BOOKING", "PER_PERSON"]),
  groupName: z.string().trim().max(80).optional().or(z.literal("")),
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
    where: { id: productId, ...adminScope },
    select: { id: true, slug: true },
  });
  if (!product) return { error: "Product not found." };

  const parsed = addonSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;
  const addonData = {
    productId: product.id,
    name: data.name,
    description: data.description || null,
    priceUsd: data.priceUsd,
    pricing: data.pricing,
    groupName: data.groupName || null,
    maxQuantity: data.maxQuantity,
    sortOrder: data.sortOrder,
    isActive: formData.get("isActive") === "on",
  };

  if (addonId) {
    await prisma.serviceAddon.update({ where: { id: addonId }, data: addonData });
  } else {
    await prisma.serviceAddon.create({ data: addonData });
  }
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
  refresh();
  return { error: null };
}

export async function deleteAddon(addonId: string): Promise<{ error: string | null }> {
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
    where: { id, ...adminScope },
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

// ---------------------------------------------------------------------------
// Car rental management (profile + rate plans)
// ---------------------------------------------------------------------------

const carProfileSchema = z.object({
  area: z.string().trim().min(2).max(80),
  vehicleClass: z.string().trim().min(2).max(40),
  seats: z.coerce.number().int().min(1).max(60),
  luggage: z.coerce.number().int().min(0).max(60),
  transmission: z.enum(["AUTOMATIC", "MANUAL"]),
  fuel: z.string().trim().max(40).optional().or(z.literal("")),
  amenities: z.string(),
});

/** Save the vehicle specs (CarProfile) of a car-rental product. */
export async function saveCarProfile(
  productId: string,
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireAdmin();

  const product = await prisma.product.findUnique({
    where: { id: productId, category: "CAR_RENTAL" },
    select: { id: true, slug: true },
  });
  if (!product) return { error: "Car product not found." };

  const parsed = carProfileSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;
  const profile = {
    area: data.area,
    vehicleClass: data.vehicleClass,
    seats: data.seats,
    luggage: data.luggage,
    transmission: data.transmission,
    fuel: data.fuel || null,
    amenities: lines(data.amenities),
    selfDriveAvailable: formData.get("selfDriveAvailable") === "on",
  };

  await prisma.carProfile.upsert({
    where: { productId: product.id },
    update: profile,
    create: { ...profile, productId: product.id },
  });
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
  refresh();
  return { error: null };
}

const carPackageSchema = z.object({
  name: z.string().trim().min(2).max(80),
  driverOption: z.enum(["WITH_DRIVER", "SELF_DRIVE"]),
  hoursPerDay: z.coerce.number().int().min(1).max(24),
  perDayUsd: z.coerce.number().positive().max(100000),
  extraHourUsd: z.coerce.number().min(0).max(10000),
  sortOrder: z.coerce.number().int().min(0).max(9999),
});

/** Create or update a rental rate plan (CarPackage) on a car product. */
export async function saveCarPackage(
  productId: string,
  packageId: string | undefined,
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireAdmin();

  const product = await prisma.product.findUnique({
    where: { id: productId, category: "CAR_RENTAL" },
    select: { id: true, slug: true },
  });
  if (!product) return { error: "Car product not found." };

  const parsed = carPackageSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;
  const packageData = {
    productId: product.id,
    name: data.name,
    driverOption: data.driverOption,
    hoursPerDay: data.hoursPerDay,
    perDayUsd: data.perDayUsd,
    extraHourUsd: data.extraHourUsd,
    sortOrder: data.sortOrder,
    isActive: formData.get("isActive") === "on",
  };

  if (packageId) {
    await prisma.carPackage.update({ where: { id: packageId }, data: packageData });
  } else {
    await prisma.carPackage.create({ data: packageData });
  }
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
  refresh();
  return { error: null };
}

/** Delete a rental rate plan. Existing bookings keep their snapshot. */
export async function deleteCarPackage(
  packageId: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const pkg = await prisma.carPackage.findUnique({
    where: { id: packageId },
    include: { product: { select: { slug: true } } },
  });
  if (!pkg) return { error: "Package not found." };
  const booked = await prisma.booking.count({
    where: { rentalPackageName: pkg.name, productId: pkg.productId },
  });
  if (booked > 0) {
    return {
      error:
        "Bookings exist for this package. Deactivate it instead of deleting.",
    };
  }
  await prisma.carPackage.delete({ where: { id: packageId } });
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${pkg.product.slug}`);
  refresh();
  return { error: null };
}
