"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { generateBookingCode } from "@/lib/booking-code";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ratesFor } from "@/lib/rates";
import { visibleService } from "@/lib/service-scope";

export interface CreateBookingInput {
  productId: string;
  /** datetime-local value, e.g. "2026-12-25T14:30" (local airport time). */
  serviceDate: string;
  adults: number;
  children: number;
  infants: number;
  /** Selected optional extras (ServiceAddon ids). */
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
    where: { id: productId, ...visibleService },
    include: {
      addons: { where: { isActive: true } },
    },
  });
  if (!product) {
    return { error: "This service is no longer available." };
  }

  const rates = ratesFor(product);
  if (!(rates.priceAdultUsd > 0))
    return { error: "Rates are not yet available." };

  // Add-ons: only active add-ons of this product can be selected; anything
  // else in the payload is rejected instead of silently dropped.
  const requestedIds = new Set(parsed.data.addonIds ?? []);
  const selectedAddons = product.addons.filter((addon) =>
    requestedIds.has(addon.id),
  );
  if (selectedAddons.length !== requestedIds.size) {
    return {
      error: "One of the selected add-ons is no longer available.",
    };
  }

  const earliest = Date.now() + product.minAdvanceHours * 60 * 60 * 1000;
  if (serviceDate.getTime() < earliest) {
    return {
      error: `Please book at least ${product.minAdvanceHours} hours before the service time.`,
    };
  }

  // Money math in integer cents to avoid float drift.
  let cents =
    adults * Math.round(Number(rates.priceAdultUsd) * 100) +
    children * Math.round(Number(rates.priceChildUsd) * 100) +
    infants * Math.round(Number(rates.priceInfantUsd) * 100);

  // PER_PERSON add-ons apply to every passenger; PER_BOOKING once only.
  const passengerCount = adults + children + infants;
  const addonRows = selectedAddons.map((addon) => {
    const quantity = addon.pricing === "PER_PERSON" ? passengerCount : 1;
    cents += quantity * Math.round(Number(addon.priceUsd) * 100);
    return {
      addonId: addon.id,
      name: addon.name,
      pricing: addon.pricing,
      unitPriceUsd: addon.priceUsd,
      quantity,
    };
  });
  const totalUsd = cents / 100;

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
          totalUsd,
          addons: { create: addonRows },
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
