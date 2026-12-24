"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { generateBookingCode } from "@/lib/booking-code";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { tierPriceForPax } from "@/lib/tour-catalog";

export interface CreateTourBookingInput {
  productId: string;
  /** Calendar date, e.g. "2026-12-30" (tour departure day). */
  date: string;
  adults: number;
  children: number;
}

export interface CreateTourBookingResult {
  error: string | null;
}

const createTourBookingSchema = z.object({
  productId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  adults: z.number().int().min(1).max(15),
  children: z.number().int().min(0).max(15),
});

/**
 * Create a PENDING tour booking from the tour detail sidebar (tondest-style:
 * departure date + Adult/Child counters, then Continue).
 *
 * Money is ALWAYS recomputed here from database prices, including the
 * group-size tier table: per-pax price = tier[adults+children], clamped to
 * the nearest published tier; an empty table falls back to the flat product
 * prices. Any total sent by the client is ignored. Add-ons are chosen later
 * in the shared checkout wizard ("Additional Service" step), exactly like
 * airport services. Redirects to the checkout on success.
 */
export async function createTourBooking(
  input: CreateTourBookingInput,
): Promise<CreateTourBookingResult> {
  const parsed = createTourBookingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Please check the tour booking form and try again." };
  }
  const { productId, date, adults, children } = parsed.data;

  // Tours depart in the morning, Bali time — the date picker is day-only.
  const serviceDate = new Date(date + "T08:00:00+08:00");
  if (Number.isNaN(serviceDate.getTime())) {
    return { error: "Please choose a valid departure date." };
  }
  if (serviceDate.getTime() <= Date.now()) {
    return { error: "The departure date must be in the future." };
  }

  const product = await prisma.product.findFirst({
    where: { id: productId, category: "TOUR_PACKAGE", isActive: true },
    include: { tourInfo: { include: { tiers: { orderBy: { pax: "asc" } } } } },
  });
  if (!product) {
    return { error: "This tour is no longer available." };
  }

  const minDays = Math.ceil(product.minAdvanceHours / 24);
  const earliest = Date.now() + product.minAdvanceHours * 60 * 60 * 1000;
  if (serviceDate.getTime() < earliest) {
    return {
      error: `Please book at least ${minDays} day(s) before the departure date.`,
    };
  }

  const pax = adults + children;
  const tiers = (product.tourInfo?.tiers ?? []).map((tier) => ({
    pax: tier.pax,
    pricePerPaxUsd: Number(tier.pricePerPaxUsd),
  }));
  const tierPrice = tierPriceForPax(tiers, pax);
  const adultUnit = tierPrice ?? Number(product.priceAdultUsd);
  const childUnit = tierPrice ?? Number(product.priceChildUsd);

  // Integer cents, same rule as the airport pipeline.
  const cents =
    adults * Math.round(adultUnit * 100) + children * Math.round(childUnit * 100);
  const totalUsd = cents / 100;

  let booking = null;
  for (let attempt = 0; attempt < 5 && !booking; attempt++) {
    try {
      booking = await prisma.booking.create({
        data: {
          code: generateBookingCode(),
          productId: product.id,
          productName: product.name,
          priceAdultUsd: adultUnit,
          priceChildUsd: childUnit,
          priceInfantUsd: 0,
          serviceDate,
          adults,
          children,
          infants: 0,
          totalUsd,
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
