"use server";

import {
  arrivalFor,
  arrivalAvailabilityError,
  arrivalSnapshot,
  parseBaliTime,
  withinBookingWindow,
} from "@/lib/arrival-services";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  passengerCount,
  passengerError,
  serviceCents,
} from "@/lib/booking-pricing";
import { bookingCapacity } from "@/lib/categories";
import { generateBookingCode } from "@/lib/booking-code";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ratesFor } from "@/lib/rates";
import { catalogScope } from "@/lib/service-scope";

export interface CreateBookingInput {
  productId: string;
  /** datetime-local value, e.g. "2026-12-25T14:30" (local airport time). */
  serviceDate: string;
  adults: number;
  children: number;
  infants: number;
}

export interface CreateBookingResult {
  error: string | null;
}

const createBookingSchema = z.object({
  productId: z.string().min(1),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  adults: z.number().int().min(1).max(50),
  children: z.number().int().min(0).max(50),
  infants: z.number().int().min(0).max(50),
});

/**
 * Create a PENDING booking from the product page.
 *
 * The total is ALWAYS recomputed here from database prices — any total sent
 * by the client is ignored. Bookings are created base-price only: add-ons
 * are chosen on checkout step 1 ("Additional Service", `saveAddonSelection`),
 * which re-prices and snapshots them. Redirects to the checkout on success.
 */
export async function createBooking(
  input: CreateBookingInput,
): Promise<CreateBookingResult> {
  const parsed = createBookingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Please check the booking form and try again." };
  }
  const { productId, adults, children, infants } = parsed.data;

  const serviceDate = parseBaliTime(parsed.data.serviceDate);
  if (!serviceDate) {
    return { error: "Please choose a valid date & time." };
  }
  if (serviceDate.getTime() <= Date.now()) {
    return { error: "The service date must be in the future." };
  }
  const invalidPassengers = passengerError(parsed.data);
  if (invalidPassengers) return { error: invalidPassengers };

  const product = await prisma.product.findFirst({
    where: { id: productId, ...catalogScope },
    include: {
      airport: { select: { code: true } },
      carPackages: { where: { isActive: true }, select: { id: true } },
    },
  });
  if (!product) {
    return { error: "This service is no longer available." };
  }
  // Per-day cars must be booked through the rental configurator, which
  // prices perDay × inclusive days; the flat generic flow would undercharge.
  if (product.category === "CAR_RENTAL" && product.carPackages.length > 0) {
    return {
      error: "Please choose a rental package on the car page to book this car.",
    };
  }

  const capacity = bookingCapacity(product);
  if (capacity && passengerCount(parsed.data) > capacity) {
    return { error: `This car accommodates up to ${capacity} guests.` };
  }

  const rates = ratesFor(product);
  if (!(rates.priceAdultUsd > 0))
    return { error: "Rates are not yet available." };

  const arrival = arrivalFor(product.slug);
  const unavailable = arrivalAvailabilityError(product);
  if (unavailable) return { error: unavailable };
  if (!withinBookingWindow(serviceDate, product.minAdvanceHours)) {
    return {
      error: `Please book at least ${product.minAdvanceHours} hours before the service time.`,
    };
  }

  // Base-price quote in integer cents (same sanity bounds as quoteBooking,
  // which prices add-on edits at checkout step 1).
  const totalCents = serviceCents(product.category, rates, parsed.data);
  if (
    !Number.isSafeInteger(totalCents) ||
    totalCents < 1 ||
    totalCents > 9_999_999_999
  ) {
    return { error: "Please check the booking quantities and prices." };
  }

  // Booking codes are unique by constraint; retry a few times on collision.
  let booking = null;
  for (let attempt = 0; attempt < 5 && !booking; attempt++) {
    try {
      booking = await prisma.booking.create({
        data: {
          code: generateBookingCode(),
          productId: product.id,
          productName: arrival?.name ?? product.name,
          arrivalSnapshot: arrival ? arrivalSnapshot(arrival) : undefined,
          ...rates,
          serviceDate,
          adults,
          children,
          infants,
          totalUsd: totalCents / 100,
          // No add-on rows and addonsCompletedAt left null: checkout step 1
          // ("Additional Service") stays open so guests pick extras there.
        },
        select: { code: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        continue; // code collision — regenerate
      }
      throw error;
    }
  }
  if (!booking) {
    return { error: "Could not create the booking, please try again." };
  }

  redirect(`/booking/${booking.code}`);
}
