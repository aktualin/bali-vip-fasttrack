"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { activeAddons } from "@/lib/addon-catalog";
import { addonSelectionSchema, quoteBooking } from "@/lib/addon-selection";
import { passengerCount, type AddonSelectionItem } from "@/lib/booking-pricing";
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
  addons?: AddonSelectionItem[];
  /** Compatibility for the original checkbox panel. */
  addonIds?: string[];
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
  addons: addonSelectionSchema.optional(),
  addonIds: z.array(z.string().min(1)).max(50).optional(),
});

/**
 * Create a PENDING booking from the product page.
 *
 * The total is ALWAYS recomputed here from database prices — any total sent
 * by the client is ignored. Redirects to the checkout on success.
 */
export async function createBooking(
  input: CreateBookingInput,
): Promise<CreateBookingResult> {
  const parsed = createBookingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Please check the booking form and try again." };
  }
  const { productId, adults, children, infants } = parsed.data;

  const serviceDate = new Date(parsed.data.serviceDate + ":00+08:00");
  if (Number.isNaN(serviceDate.getTime())) {
    return { error: "Please choose a valid date & time." };
  }
  if (serviceDate.getTime() <= Date.now()) {
    return { error: "The service date must be in the future." };
  }
  if (infants > adults) {
    return { error: "Each infant must be accompanied by an adult." };
  }

  const product = await prisma.product.findFirst({
    where: { id: productId, ...catalogScope },
    include: {
      addons: activeAddons,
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

  const earliest = Date.now() + product.minAdvanceHours * 60 * 60 * 1000;
  if (serviceDate.getTime() < earliest) {
    return {
      error: `Please book at least ${product.minAdvanceHours} hours before the service time.`,
    };
  }

  if (parsed.data.addons && parsed.data.addonIds) {
    return { error: "Please submit one add-on selection." };
  }
  const selection =
    parsed.data.addons ??
    parsed.data.addonIds?.map((addonId) => ({ addonId, quantity: 1 })) ??
    [];
  const quote = quoteBooking(product, rates, parsed.data, selection);
  if ("error" in quote) return { error: quote.error };

  // Booking codes are unique by constraint; retry a few times on collision.
  let booking = null;
  for (let attempt = 0; attempt < 5 && !booking; attempt++) {
    try {
      booking = await prisma.booking.create({
        data: {
          code: generateBookingCode(),
          productId: product.id,
          productName: product.name,
          ...rates,
          serviceDate,
          adults,
          children,
          infants,
          totalUsd: quote.totalUsd,
          // Leave the first step open so guests can review/change the extras.
          addons: { create: quote.rows },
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
