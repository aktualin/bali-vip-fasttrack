import type { Category } from "./generated/prisma/enums";

export const categories = {
  AIRPORT_SERVICE: {
    label: "Airport Service",
    path: "/airport",
    directory: "/cari/airport-service",
  },
  CAR_RENTAL: {
    label: "Car Rental",
    path: "/car-rental",
    directory: "/car-rental",
  },
  TOUR_PACKAGE: {
    label: "Tour Package",
    path: "/tour-package",
    directory: "/tour-package",
  },
  ACTIVITY: { label: "Activities", path: "/activity", directory: "/activity" },
} satisfies Record<
  Category,
  { label: string; path: string; directory: string }
>;

export type TripCategory = Exclude<Category, "AIRPORT_SERVICE">;

// Capacity applies only to the example one-car package, never to a transfer add-on.
export const sampleRental = { slug: "bali-car-with-driver", seats: 3 } as const;

export function bookingCapacity(product: { category: Category; slug: string }) {
  return product.category === "CAR_RENTAL" && product.slug === sampleRental.slug
    ? sampleRental.seats
    : undefined;
}
