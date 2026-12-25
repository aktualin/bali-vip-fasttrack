import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { TAG_PRODUCTS } from "@/lib/catalog";

/**
 * Car-rental catalog data access (category CAR_RENTAL).
 *
 * Vehicles are Products with a CarProfile (specs) and CarPackages (rate
 * plans: driver option × included hours per day). Reads are cached with
 * `use cache` + cacheTag(TAG_PRODUCTS) like the airport catalog; every admin
 * mutation of cars/packages/add-ons calls updateTag(TAG_PRODUCTS) and
 * updateTag(`product:<slug>`).
 */

export const carScope = {
  category: "CAR_RENTAL",
  isActive: true,
} satisfies Prisma.ProductWhereInput;

export type CarDriverOption = "WITH_DRIVER" | "SELF_DRIVE";
export type CarSort = "recommended" | "price-asc" | "price-desc" | "seats-desc";

export interface CarFilters {
  city?: string;
  area?: string;
  driver?: CarDriverOption;
  vehicleClass?: string;
  transmission?: "AUTOMATIC" | "MANUAL";
  /** "5" | "6-7" | "8" buckets, tondest-style. */
  seats?: "5" | "6-7" | "8";
  maxPriceUsd?: number;
  sort?: CarSort;
}

const carCardSelect = {
  id: true,
  slug: true,
  name: true,
  shortDescription: true,
  country: true,
  locationLabel: true,
  minAdvanceHours: true,
  isFeatured: true,
  sortOrder: true,
  images: {
    where: { order: 0 },
    take: 1,
    select: { url: true, alt: true },
  },
  carProfile: true,
  carPackages: {
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { perDayUsd: "asc" }],
    select: {
      id: true,
      driverOption: true,
      hoursPerDay: true,
      perDayUsd: true,
      extraHourUsd: true,
    },
  },
} satisfies Prisma.ProductSelect;

/** Inclusive rental days in calendar terms (28 → 30 Dec = 3 days). */
export function rentalDayCount(startDate: string, endDate: string): number {
  const start = Date.parse(startDate + "T00:00:00Z");
  const end = Date.parse(endDate + "T00:00:00Z");
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.round((end - start) / 86400000) + 1;
}

function seatsBucket(seats: number): "5" | "6-7" | "8" {
  if (seats <= 5) return "5";
  if (seats <= 7) return "6-7";
  return "8";
}

function toCard(product: CarCardRaw) {
  const profile = product.carProfile;
  if (!profile) return null;
  const packages = product.carPackages.map((pkg) => ({
    ...pkg,
    perDayUsd: Number(pkg.perDayUsd),
    extraHourUsd: Number(pkg.extraHourUsd),
  }));
  const fromPrice = packages.reduce(
    (min, pkg) => Math.min(min, pkg.perDayUsd),
    Number.POSITIVE_INFINITY,
  );
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    shortDescription: product.shortDescription,
    country: product.country,
    locationLabel: product.locationLabel,
    minAdvanceHours: product.minAdvanceHours,
    isFeatured: product.isFeatured,
    sortOrder: product.sortOrder,
    image: product.images[0] ?? null,
    profile,
    packages,
    fromPriceUsd: Number.isFinite(fromPrice) ? fromPrice : 0,
  };
}

type CarCardRaw = Awaited<ReturnType<typeof queryCars>>[number];

export type CarCard = NonNullable<ReturnType<typeof toCard>>;

function isListable(car: ReturnType<typeof toCard>): car is CarCard {
  return car !== null && car.packages.length > 0 && car.fromPriceUsd > 0;
}

function queryCars() {
  return prisma.product.findMany({
    where: carScope,
    orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: carCardSelect,
  });
}

export interface CarCityOption {
  city: string;
  count: number;
  /** Representative photo: the first listed car of the city. */
  imageUrl: string | null;
  imageAlt: string | null;
}

/**
 * Destinations offered by active cars, busiest first — the home hero
 * "Top destinations" tiles and the listing Location picker. The tile photo
 * is the city's first listed car (fleet shot), like the reference design.
 */
export async function getCarCities(): Promise<CarCityOption[]> {
  "use cache";
  cacheTag(TAG_PRODUCTS);
  cacheLife("hours");

  const rows = await queryCars();
  const cities = new Map<string, CarCityOption>();
  for (const row of rows) {
    const card = toCard(row);
    if (!card || !isListable(card)) continue;
    const city = card.profile.city;
    const entry = cities.get(city);
    if (entry) entry.count += 1;
    else
      cities.set(city, {
        city,
        count: 1,
        imageUrl: card.image?.url ?? null,
        imageAlt: card.image?.alt ?? null,
      });
  }
  return Array.from(cities.values()).sort(
    (a, b) => b.count - a.count || a.city.localeCompare(b.city),
  );
}

/**
 * Active cars with their rate plans, filtered & sorted server-side.
 * Prices are plain numbers (Decimal never crosses the RSC/cache boundary).
 */
export async function listCars(filters: CarFilters = {}) {
  "use cache";
  cacheTag(TAG_PRODUCTS);
  cacheLife("hours");

  const rows = await queryCars();
  let cars = rows.map(toCard).filter(isListable);

  if (filters.city) cars = cars.filter((car) => car.profile.city === filters.city);
  if (filters.area) cars = cars.filter((car) => car.profile.area === filters.area);
  if (filters.vehicleClass)
    cars = cars.filter((car) => car.profile.vehicleClass === filters.vehicleClass);
  if (filters.transmission)
    cars = cars.filter((car) => car.profile.transmission === filters.transmission);
  if (filters.seats)
    cars = cars.filter((car) => seatsBucket(car.profile.seats) === filters.seats);
  if (filters.driver)
    cars = cars.filter((car) =>
      car.packages.some((pkg) => pkg.driverOption === filters.driver),
    );
  if (filters.maxPriceUsd && filters.maxPriceUsd > 0)
    cars = cars.filter((car) => car.fromPriceUsd <= filters.maxPriceUsd!);

  const priceOf = (car: (typeof cars)[number]) =>
    filters.driver
      ? Math.min(
          ...car.packages
            .filter((pkg) => pkg.driverOption === filters.driver)
            .map((pkg) => pkg.perDayUsd),
        )
      : car.fromPriceUsd;

  switch (filters.sort) {
    case "price-asc":
      cars.sort((a, b) => priceOf(a) - priceOf(b));
      break;
    case "price-desc":
      cars.sort((a, b) => priceOf(b) - priceOf(a));
      break;
    case "seats-desc":
      cars.sort((a, b) => b.profile.seats - a.profile.seats);
      break;
    default:
      cars.sort(
        (a, b) =>
          Number(b.isFeatured) - Number(a.isFeatured) ||
          a.sortOrder - b.sortOrder ||
          a.name.localeCompare(b.name),
      );
  }
  return cars;
}

/**
 * Facet counts/prices for the chips (area & class) + price ceiling, scoped
 * to the selected city so "All · N units" and the class from-prices describe
 * the destination the guest is browsing (reference design).
 */
export async function carFacets(driver?: CarDriverOption, city?: string) {
  "use cache";
  cacheTag(TAG_PRODUCTS);
  cacheLife("hours");

  const rows = await queryCars();
  const cars = rows
    .map(toCard)
    .filter(isListable)
    .filter((car) => !city || car.profile.city === city);

  const forDriver = (car: (typeof cars)[number]) =>
    driver
      ? car.packages.filter((pkg) => pkg.driverOption === driver)
      : car.packages;

  const group = (key: (car: (typeof cars)[number]) => string) => {
    const out = new Map<string, { count: number; fromPriceUsd: number }>();
    for (const car of cars) {
      const packages = forDriver(car);
      if (packages.length === 0) continue;
      const k = key(car);
      const from = Math.min(...packages.map((pkg) => pkg.perDayUsd));
      const current = out.get(k);
      out.set(k, {
        count: (current?.count ?? 0) + 1,
        fromPriceUsd: Math.min(current?.fromPriceUsd ?? from, from),
      });
    }
    return Array.from(out, ([name, value]) => ({ name, ...value })).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  };

  return {
    areas: group((car) => car.profile.area),
    classes: group((car) => car.profile.vehicleClass),
    maxPriceUsd: cars.reduce(
      (max, car) => Math.max(max, car.fromPriceUsd),
      0,
    ),
  };
}

/** Full car for the detail page: profile, active packages, add-ons, images. */
export async function getCarBySlug(slug: string) {
  "use cache";
  cacheTag(TAG_PRODUCTS, `product:${slug}`);
  cacheLife("hours");

  const product = await prisma.product.findFirst({
    where: { ...carScope, AND: { slug } },
    include: {
      images: { orderBy: { order: "asc" } },
      carProfile: true,
      carPackages: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { perDayUsd: "asc" }],
      },
      addons: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      },
    },
  });
  if (!product || !product.carProfile) return null;
  const carProfile = product.carProfile;
  return {
    ...product,
    carProfile,
    priceAdultUsd: Number(product.priceAdultUsd),
    priceChildUsd: Number(product.priceChildUsd),
    priceInfantUsd: Number(product.priceInfantUsd),
    carPackages: product.carPackages.map((pkg) => ({
      ...pkg,
      perDayUsd: Number(pkg.perDayUsd),
      extraHourUsd: Number(pkg.extraHourUsd),
    })),
    addons: product.addons.map((addon) => ({
      ...addon,
      priceUsd: Number(addon.priceUsd),
    })),
  };
}
