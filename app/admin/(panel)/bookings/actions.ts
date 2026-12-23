"use server";

import { refresh } from "next/cache";

import { requireAdmin } from "@/lib/auth-guard";
import { generateVoucherCode } from "@/lib/booking-code";
import { Prisma } from "@/lib/generated/prisma/client";
import type { BookingStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

/**
 * Allowed booking status transitions (admin-driven).
 * PENDING → PAYMENT_PAID normally happens via the Midtrans webhook; the
 * admin override exists for offline payments (direct bank transfer).
 */
const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ["PAYMENT_PAID", "CANCELLED"],
  PAYMENT_PAID: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function allowedStatuses(
  current: BookingStatus,
): Promise<BookingStatus[]> {
  return ALLOWED_TRANSITIONS[current] ?? [];
}

export async function setBookingStatus(
  bookingId: string,
  next: BookingStatus,
): Promise<{ error: string | null }> {
  await requireAdmin();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { status: true },
  });
  if (!booking) return { error: "Booking not found." };

  const allowed = ALLOWED_TRANSITIONS[booking.status] ?? [];
  if (!allowed.includes(next)) {
    return {
      error: `Cannot move a ${booking.status} booking to ${next}.`,
    };
  }

  // Moving to CONFIRMED issues the voucher in the same step.
  if (next === "CONFIRMED") {
    await issueVoucherInternal(bookingId);
  } else {
    await prisma.booking.update({
      where: { id: bookingId },
      data: { status: next },
    });
  }

  refresh();
  return { error: null };
}

/** Confirm a paid booking and generate its voucher code (idempotent). */
async function issueVoucherInternal(bookingId: string): Promise<void> {
  const existing = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { voucherCode: true },
  });
  if (existing?.voucherCode) {
    await prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CONFIRMED" },
    });
    return;
  }

  // Voucher codes are unique by constraint — retry on the rare collision.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await prisma.booking.update({
        where: { id: bookingId },
        data: {
          status: "CONFIRMED",
          voucherCode: generateVoucherCode(),
          voucherIssuedAt: new Date(),
        },
      });
      return;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        continue;
      }
      throw error;
    }
  }
  throw new Error("Could not generate a unique voucher code, try again.");
}

export async function issueVoucher(
  bookingId: string,
): Promise<{ error: string | null }> {
  await requireAdmin();
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { status: true },
  });
  if (!booking) return { error: "Booking not found." };
  if (booking.status !== "PAYMENT_PAID" && booking.status !== "CONFIRMED") {
    return { error: "Only paid bookings can get a voucher." };
  }
  await issueVoucherInternal(bookingId);
  refresh();
  return { error: null };
}
