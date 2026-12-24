"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { generateBookingCode } from "@/lib/booking-code";
import { rentalDayCount } from "@/lib/cars";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface CreateRentalBookingInput {
  slug: string;
  packageId: string;
  /** YYYY-MM-DD (Bali local calendar days). */
  startDate: string;
  endDate: string;
  /** HH:mm pickup time, Bali local. */
  startTime: string;
  /** HH:mm return time, Bali local. */
  endTime: string;
}

export interface CreateRentalResult {
  error: string | null;
}

const inputSchema = z.object({
  slug: z.string().min(1),
  packageId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
});

/**
 * Create a PENDING car-rental booking from the car detail page.
 *
 * The total is ALWAYS recomputed here from the database package price
 * (per-day rate × inclusive rental days, integer cents); anything the client
 * displayed is ignored. Add-ons are chosen in checkout step 1 and re-priced
 * server-side by `saveAddonSelection`, exactly like airport services.
 */
export async function createRentalBooking(
  input: CreateRentalBookingInput,
): Promise<CreateRentalResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Please check the rental dates and try again." };
  }
  const { slug, packageId, startDate, endDate, startTime, endTime } =
    parsed.data;

  const days = rentalDayCount(startDate, endDate);
  if (days < 1) {
    return { error: "The return date must be on or after the pickup date." };
  }
  // Same money sanity bound as quoteBooking: refuse totals that cannot be
  // stored (Decimal(10,2)) or charged (gateway int caps) instead of crashing
  // or parking unpayable junk rows.
  if (days > 365) {
    return {
      error: "For rentals longer than 365 days, please contact us for a quote.",
    };
  }

  const rentalStart = new Date(`${startDate}T${startTime}:00+08:00`);
  const rentalEnd = new Date(`${endDate}T${endTime}:00+08:00`);
  if (
    Number.isNaN(rentalStart.getTime()) ||
    Number.isNaN(rentalEnd.getTime())
  ) {
    return { error: "Please choose a valid date & time." };
  }
  if (rentalStart.getTime() <= Date.now()) {
    return { error: "The pickup time has already passed. Please choose a future date & time." };
  }
  if (rentalEnd.getTime() <= rentalStart.getTime()) {
    return {
      error: "The return date & time must be after the pickup date & time.",
    };
  }

  const product = await prisma.product.findFirst({
    where: {
      category: "CAR_RENTAL",
      isActive: true,
      AND: { slug },
    },
    include: {
      carPackages: { where: { id: packageId, isActive: true } },
    },
  });
  const pkg = product?.carPackages[0];
  if (!product || !pkg) {
    return { error: "This car or package is no longer available." };
  }

  const earliest = Date.now() + product.minAdvanceHours * 60 * 60 * 1000;
  if (rentalStart.getTime() < earliest) {
    return {
      error: `Please book at least ${product.minAdvanceHours} hours before the pickup time.`,
    };
  }

  // Money math in integer cents: per-day rate × inclusive days, with the
  // same storage/charge range check quoteBooking applies.
  const cents = days * Math.round(Number(pkg.perDayUsd) * 100);
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > 9_999_999_999) {
    return { error: "This rental total is outside the bookable range." };
  }
  const totalUsd = cents / 100;

  let booking = null;
  for (let attempt = 0; attempt < 5 && !booking; attempt++) {
    try {
      booking = await prisma.booking.create({
        data: {
          code: generateBookingCode(),
          productId: product.id,
          productName: product.name,
          // Snapshot the fully-computed rental base as the per-car price so
          // lib/booking-pricing's CAR_RENTAL branch (one car, no passenger
          // multiplier) recomputes exactly this amount in every guard
          // (tour-booking precedent). The per-day breakdown lives in rental*.
          priceAdultUsd: totalUsd,
          priceChildUsd: 0,
          priceInfantUsd: 0,
          serviceDate: rentalStart,
          rentalStart,
          rentalEnd,
          rentalDays: days,
          rentalDriverOption: pkg.driverOption,
          rentalPackageName: pkg.name,
          rentalHoursPerDay: pkg.hoursPerDay,
          rentalPerDayUsd: pkg.perDayUsd,
          rentalExtraHourUsd: pkg.extraHourUsd,
          adults: 1,
          children: 0,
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
