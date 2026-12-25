"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { Prisma } from "@/lib/generated/prisma/client";
import { requireAdmin } from "@/lib/auth-guard";
import { TAG_PRODUCTS } from "@/lib/catalog";
import { contentTypeFor, deleteManagedImage, uploadImage } from "@/lib/media";
import { isManagedMediaUrl, productImageKey } from "@/lib/media-url";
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
  sortOrder: z.coerce.number().int().min(0).max(9999),
});

/** "one item per line" textarea → clean string[] */
function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Tiptap's empty editor submits <p></p> / <p><br></p> — store that as "empty". */
function normalizeRich(value: string | null | undefined): string {
  const trimmed = (value ?? "").trim();
  return /^<p>(\s*<br\s*\/?>\s*)?<\/p>$/i.test(trimmed) ? "" : trimmed;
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
    // Images are managed by the image manager (upload/delete/reorder actions
    // below) — saveProduct must never rewrite ProductImage rows.
    await prisma.product.update({
      where: { id, ...serviceScope },
      data: productData,
    });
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
      data: productData,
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

/* ---------------------------------------------------------------- */
/* Add-on MASTER catalog + product paste links                        */
/* ---------------------------------------------------------------- */

const addonMasterSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(120),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  priceUsd: z.coerce.number().min(0).max(100000),
  pricing: z.enum(["PER_BOOKING", "PER_PERSON"]),
  groupName: z.string().trim().max(80).optional().or(z.literal("")),
  selectMode: z.enum(["MULTIPLE", "SINGLE"]),
  sortOrder: z.coerce.number().int().min(0).max(9999),
});

export interface AddonFormState {
  error: string | null;
}

async function findScopedProduct(productId: string) {
  return prisma.product.findUnique({
    where: { id: productId, ...serviceScope },
    select: { id: true, slug: true },
  });
}

/**
 * Create or update a MASTER add-on (masterId undefined = new). The group's
 * selectMode is synced across every master sharing the groupName, so the
 * heading behaves identically on every product. Optional attachProductId
 * pastes the (new) master onto a product in the same call (quick-create).
 * Invalidates every linked product's cache tag — editing a master changes
 * what N product pages show.
 */
export async function saveAddonMaster(
  masterId: string | undefined,
  attachProductId: string | undefined,
  _prevState: AddonFormState,
  formData: FormData,
): Promise<AddonFormState> {
  await requireAdmin();

  const parsed = addonMasterSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;
  const masterData = {
    name: data.name,
    description: normalizeRich(data.description) || null,
    priceUsd: data.priceUsd,
    pricing: data.pricing,
    groupName: data.groupName || null,
    selectMode: data.selectMode,
    sortOrder: data.sortOrder,
    isActive: formData.get("isActive") === "on",
  };

  let attach: { id: string; slug: string } | null = null;
  if (attachProductId) {
    attach = await findScopedProduct(attachProductId);
    if (!attach) return { error: "Product not found." };
  }

  await prisma.$transaction(async (tx) => {
    const master = masterId
      ? await tx.addonMaster.update({ where: { id: masterId }, data: masterData })
      : await tx.addonMaster.create({ data: masterData });
    if (data.groupName) {
      await tx.addonMaster.updateMany({
        where: { groupName: data.groupName, id: { not: master.id } },
        data: { selectMode: data.selectMode },
      });
    }
    if (attach) {
      await tx.productAddon.upsert({
        where: { productId_masterId: { productId: attach.id, masterId: master.id } },
        create: { productId: attach.id, masterId: master.id },
        update: {},
      });
    }
  });
  await invalidateMasters([masterId ?? null]);
  if (attach) updateTag(`product:${attach.slug}`);
  refresh();
  return { error: null };
}

/** Bust TAG_PRODUCTS + every product slug a master is pasted onto. */
async function invalidateMasters(masterIds: Array<string | null>) {
  const ids = masterIds.filter((id): id is string => Boolean(id));
  updateTag(TAG_PRODUCTS);
  if (ids.length === 0) return;
  const links = await prisma.productAddon.findMany({
    where: { masterId: { in: ids } },
    select: { product: { select: { slug: true } } },
  });
  for (const link of links) updateTag(`product:${link.product.slug}`);
}

/** Delete a master (cascades its paste links). Bookings keep snapshots. */
export async function deleteAddonMaster(
  masterId: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const master = await prisma.addonMaster.findUnique({
    where: { id: masterId },
    include: { _count: { select: { productLinks: true } } },
  });
  if (!master) return { error: "Add-on not found." };
  await invalidateMasters([masterId]);
  await prisma.addonMaster.delete({ where: { id: masterId } });
  updateTag(TAG_PRODUCTS);
  refresh();
  return { error: null };
}

/** Paste: attach an active master to a product. */
export async function attachAddon(
  productId: string,
  masterId: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const [product, master] = await Promise.all([
    findScopedProduct(productId),
    prisma.addonMaster.findUnique({ where: { id: masterId }, select: { id: true } }),
  ]);
  if (!product) return { error: "Product not found." };
  if (!master) return { error: "Master add-on not found." };
  await prisma.productAddon.upsert({
    where: { productId_masterId: { productId: product.id, masterId } },
    create: { productId: product.id, masterId },
    update: {},
  });
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
  refresh();
  return { error: null };
}

/** Un-paste a master from a product (snapshot history untouched). */
export async function detachAddon(
  productId: string,
  masterId: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const product = await findScopedProduct(productId);
  if (!product) return { error: "Product not found." };
  await prisma.productAddon.deleteMany({
    where: { productId: product.id, masterId },
  });
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
  refresh();
  return { error: null };
}

/** Per-product price override. Empty field clears it (back to master price). */
export async function setAddonPriceOverride(
  productId: string,
  masterId: string,
  formData: FormData,
): Promise<void> {
  await requireAdmin();
  const product = await findScopedProduct(productId);
  if (!product) return;
  const raw = String(formData.get("override") ?? "").trim();
  let price: number | null = null;
  if (raw) {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100000) return;
    price = parsed;
  }
  await prisma.productAddon.updateMany({
    where: { productId: product.id, masterId },
    data: { priceUsd: price },
  });
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
  refresh();
}

/** Paste-order per product: masterIds in desired display order (cover first). */
export async function reorderProductAddons(
  productId: string,
  masterIds: string[],
): Promise<{ error: string | null }> {
  await requireAdmin();
  const product = await findScopedProduct(productId);
  if (!product) return { error: "Product not found." };
  const links = await prisma.productAddon.findMany({
    where: { productId: product.id },
    select: { masterId: true },
  });
  const known = new Set(links.map((link) => link.masterId));
  const sorted = masterIds.filter((id) => known.has(id));
  for (const link of links) if (!sorted.includes(link.masterId)) sorted.push(link.masterId);
  await prisma.$transaction(
    sorted.map((masterId, sortOrder) =>
      prisma.productAddon.updateMany({
        where: { productId: product.id, masterId },
        data: { sortOrder },
      }),
    ),
  );
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${product.slug}`);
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

/* ------------------------------------------------------------------------ */
/* Tour-package extension (TourPackageInfo / TourItineraryStop / TourPriceTier) */
/* ------------------------------------------------------------------------ */

export interface TourFormState {
  error: string | null;
}

/**
 * The product being edited must exist inside the admin scope AND be a
 * TOUR_PACKAGE — the tour editor never renders for other categories and the
 * actions re-check server-side (proxy vs. real authorization rule).
 */
async function findTourProduct(productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId, ...serviceScope },
    select: { id: true, slug: true, category: true },
  });
  if (!product) return null;
  if (product.category !== "TOUR_PACKAGE") return null;
  return product;
}

function invalidateTourCache(slug: string) {
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${slug}`);
}

const tourInfoSchema = z.object({
  destination: z.string().trim().min(2, "Destination is too short").max(120),
  durationDays: z.coerce.number().int().min(1).max(60),
  nights: z.coerce.number().int().min(0).max(60),
  packageTag: z.string().trim().max(40).optional().or(z.literal("")),
  // One highlight per line (emoji prefixes allowed), same convention as
  // inclusions/exclusions on the product form.
  highlights: z.string(),
  // Rich text: HTML wrapper tags add overhead to the visible length.
  termsAndConditions: z
    .string()
    .trim()
    .max(8000)
    .optional()
    .or(z.literal("")),
});

/** Upsert the 1-1 TourPackageInfo row of a TOUR_PACKAGE product. */
export async function saveTourInfo(
  productId: string,
  _prevState: TourFormState,
  formData: FormData,
): Promise<TourFormState> {
  await requireAdmin();
  const product = await findTourProduct(productId);
  if (!product) return { error: "Tour product not found." };

  const parsed = tourInfoSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;
  const infoData = {
    destination: data.destination,
    durationDays: data.durationDays,
    nights: data.nights,
    packageTag: data.packageTag || null,
    highlights: lines(data.highlights),
    termsAndConditions: normalizeRich(data.termsAndConditions) || null,
  };

  await prisma.tourPackageInfo.upsert({
    where: { productId: product.id },
    create: { productId: product.id, ...infoData },
    update: infoData,
  });
  invalidateTourCache(product.slug);
  refresh();
  return { error: null };
}

const tourStopSchema = z.object({
  day: z.coerce.number().int().min(1).max(60),
  name: z.string().trim().min(2, "Name is too short").max(140),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  // One tag per line, e.g. "Admission Ticket Included".
  tags: z.string(),
  sortOrder: z.coerce.number().int().min(0).max(9999),
});

/** Create or update an itinerary stop (stopId undefined = new). */
export async function saveTourStop(
  productId: string,
  stopId: string | undefined,
  _prevState: TourFormState,
  formData: FormData,
): Promise<TourFormState> {
  await requireAdmin();
  const product = await findTourProduct(productId);
  if (!product) return { error: "Tour product not found." };

  const info = await prisma.tourPackageInfo.findUnique({
    where: { productId: product.id },
    select: { productId: true },
  });
  if (!info) return { error: "Save the tour details first." };

  const parsed = tourStopSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;
  const stopData = {
    tourInfoId: product.id,
    day: data.day,
    name: data.name,
    description: normalizeRich(data.description) || null,
    tags: lines(data.tags),
    sortOrder: data.sortOrder,
  };

  if (stopId) {
    // Scoped by tourInfoId so a stop of another product can never be hit.
    await prisma.tourItineraryStop.update({
      where: { id: stopId, tourInfoId: product.id },
      data: stopData,
    });
  } else {
    await prisma.tourItineraryStop.create({ data: stopData });
  }
  invalidateTourCache(product.slug);
  refresh();
  return { error: null };
}

export async function deleteTourStop(
  stopId: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const stop = await prisma.tourItineraryStop.findUnique({
    where: { id: stopId },
    include: { tour: { include: { product: { select: { slug: true } } } } },
  });
  if (!stop) return { error: "Itinerary stop not found." };
  await prisma.tourItineraryStop.delete({ where: { id: stopId } });
  invalidateTourCache(stop.tour.product.slug);
  refresh();
  return { error: null };
}

const tourTierSchema = z.object({
  pax: z.coerce.number().int().min(1).max(100),
  pricePerPaxUsd: z.coerce.number().positive().max(100000),
});

/**
 * Create or update a group-size price tier (tierId undefined = new).
 * Empty tier table = flat product pricing (see lib/tour-catalog.ts).
 */
export async function saveTourTier(
  productId: string,
  tierId: string | undefined,
  _prevState: TourFormState,
  formData: FormData,
): Promise<TourFormState> {
  await requireAdmin();
  const product = await findTourProduct(productId);
  if (!product) return { error: "Tour product not found." };

  const info = await prisma.tourPackageInfo.findUnique({
    where: { productId: product.id },
    select: { productId: true },
  });
  if (!info) return { error: "Save the tour details first." };

  const parsed = tourTierSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: `${first.path.join(".")}: ${first.message}` };
  }
  const data = parsed.data;
  const tierData = {
    tourInfoId: product.id,
    pax: data.pax,
    pricePerPaxUsd: data.pricePerPaxUsd,
  };

  try {
    if (tierId) {
      await prisma.tourPriceTier.update({
        where: { id: tierId, tourInfoId: product.id },
        data: tierData,
      });
    } else {
      await prisma.tourPriceTier.create({ data: tierData });
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: `A tier for ${data.pax} pax already exists.` };
    }
    throw error;
  }
  invalidateTourCache(product.slug);
  refresh();
  return { error: null };
}

export async function deleteTourTier(
  tierId: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const tier = await prisma.tourPriceTier.findUnique({
    where: { id: tierId },
    include: { tour: { include: { product: { select: { slug: true } } } } },
  });
  if (!tier) return { error: "Price tier not found." };
  await prisma.tourPriceTier.delete({ where: { id: tierId } });
  invalidateTourCache(tier.tour.product.slug);
  refresh();
  return { error: null };
}
// ---------------------------------------------------------------------------
// Car rental management (profile + rate plans)
// ---------------------------------------------------------------------------

const carProfileSchema = z.object({
  city: z.string().trim().min(2).max(80),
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
    city: data.city,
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
    const updated = await prisma.carPackage.updateMany({
      where: { id: packageId, productId: product.id },
      data: packageData,
    });
    if (updated.count === 0) {
      return { error: "That package no longer belongs to this car." };
    }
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

/* ------------------------------------------------------------------------ */
/* Product images (Supabase Storage) — upload / alt / reorder / delete        */
/* ------------------------------------------------------------------------ */

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES_PER_PRODUCT = 10;

export interface ImageManagerState {
  error: string | null;
}

async function findImageProduct(productId: string) {
  return prisma.product.findUnique({
    where: { id: productId, ...serviceScope },
    select: { id: true, slug: true },
  });
}

function invalidateProductCache(slug: string) {
  updateTag(TAG_PRODUCTS);
  updateTag(`product:${slug}`);
}

/** Accepts File entries under "files" (multi-select upload). */
export async function uploadProductImages(
  productId: string,
  _prevState: ImageManagerState,
  formData: FormData,
): Promise<ImageManagerState> {
  await requireAdmin();
  const product = await findImageProduct(productId);
  if (!product) return { error: "Product not found." };

  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);
  if (files.length === 0) return { error: "Choose at least one image file." };

  const existing = await prisma.productImage.count({ where: { productId } });
  if (existing + files.length > MAX_IMAGES_PER_PRODUCT) {
    return {
      error: `A product can have at most ${MAX_IMAGES_PER_PRODUCT} images (${existing} stored now).`,
    };
  }

  let order = existing;
  for (const file of files) {
    const contentType = contentTypeFor(file.name);
    if (!contentType) {
      return { error: `"${file.name}": unsupported file type (png/jpg/webp/gif/svg/avif only).` };
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return { error: `"${file.name}" is larger than 5 MB.` };
    }
    const ext = file.name.slice(file.name.lastIndexOf("."));
    const stem = file.name
      .slice(0, file.name.lastIndexOf("."))
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/(^-|-$)+/g, "")
      .slice(0, 60);
    const unique = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const key = productImageKey(productId, `${stem || "image"}-${unique}${ext.toLowerCase()}`);
    const url = await uploadImage(key, new Uint8Array(await file.arrayBuffer()), contentType);
    await prisma.productImage.create({
      data: { productId, url, alt: null, order: order++ },
    });
  }
  invalidateProductCache(product.slug);
  refresh();
  return { error: null };
}

export async function saveProductImageAlt(
  productId: string,
  imageId: string,
  formData: FormData,
): Promise<void> {
  await requireAdmin();
  const product = await findImageProduct(productId);
  if (!product) return;
  const alt = String(formData.get("alt") ?? "").trim().slice(0, 200);
  await prisma.productImage.updateMany({
    where: { id: imageId, productId },
    data: { alt: alt || null },
  });
  invalidateProductCache(product.slug);
  refresh();
}

/** ids = image ids in the desired order (cover first). */
export async function reorderProductImages(
  productId: string,
  ids: string[],
): Promise<{ error: string | null }> {
  await requireAdmin();
  const product = await findImageProduct(productId);
  if (!product) return { error: "Product not found." };
  const rows = await prisma.productImage.findMany({
    where: { productId },
    select: { id: true },
  });
  const known = new Set(rows.map((row) => row.id));
  const sorted = ids.filter((id) => known.has(id));
  // Any row missing from the payload goes last (keeps every image visible).
  for (const row of rows) if (!sorted.includes(row.id)) sorted.push(row.id);
  await prisma.$transaction(
    sorted.map((id, order) =>
      prisma.productImage.updateMany({ where: { id, productId }, data: { order } }),
    ),
  );
  invalidateProductCache(product.slug);
  refresh();
  return { error: null };
}

export async function deleteProductImage(
  productId: string,
  imageId: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const product = await findImageProduct(productId);
  if (!product) return { error: "Product not found." };
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId },
    select: { url: true },
  });
  if (!image) return { error: "Image not found on this product." };
  await prisma.productImage.delete({ where: { id: imageId } });
  // S3 cleanup only for our bucket, and only when no other row shares the key.
  if (isManagedMediaUrl(image.url)) {
    const others = await prisma.productImage.count({
      where: { url: image.url, id: { not: imageId } },
    });
    if (others === 0) await deleteManagedImage(image.url);
  }
  invalidateProductCache(product.slug);
  refresh();
  return { error: null };
}
