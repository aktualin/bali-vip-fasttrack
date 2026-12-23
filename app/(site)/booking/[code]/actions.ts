"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

export interface DetailsState {
  error: string | null;
  fieldErrors?: Record<string, string>;
}

const passengerSchema = z.object({
  type: z.enum(["ADULT", "CHILD", "INFANT"]),
  firstName: z.string().min(1, "Required"),
  lastName: z.string().min(1, "Required"),
  passportNumber: z
    .string()
    .trim()
    .min(4, "Passport number looks too short")
    .max(20)
    .optional()
    .or(z.literal("")),
});

const detailsSchema = z.object({
  airline: z.string().trim().min(2, "Required").max(80),
  flightNumber: z
    .string()
    .trim()
    .min(2, "Required")
    .max(12)
    .transform((value) => value.toUpperCase().replace(/\s+/g, "")),
  contactName: z.string().trim().min(2, "Required").max(120),
  contactEmail: z.email("Enter a valid email"),
  contactPhone: z
    .string()
    .trim()
    .min(6, "Required")
    .max(24)
    .transform((value) => value.replace(/[^\d+]/g, "")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

/**
 * Checkout step 1: save passenger + flight + contact details.
 * Works on the PENDING booking identified by its code; re-submission
 * replaces the passenger set (idempotent form).
 */
export async function saveBookingDetails(
  code: string,
  _prevState: DetailsState,
  formData: FormData,
): Promise<DetailsState> {
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
  });
  if (!booking) return { error: "Booking not found." };
  if (booking.status !== "PENDING") {
    return { error: "These details can no longer be changed." };
  }

  // Collect repeated passenger rows: pax-<n>-<field>
  const passengerRows = new Map<string, Record<string, string>>();
  formData.forEach((value, key) => {
    const match = key.match(/^pax-(\d+)-(.+)$/);
    if (!match || typeof value !== "string") return;
    const row = passengerRows.get(match[1]) ?? {};
    row[match[2]] = value;
    passengerRows.set(match[1], row);
  });
  const passengers = Array.from(passengerRows.entries())
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([, row]) => row);

  const parsed = detailsSchema.safeParse({
    airline: formData.get("airline"),
    flightNumber: formData.get("flightNumber"),
    contactName: formData.get("contactName"),
    contactEmail: formData.get("contactEmail"),
    contactPhone: formData.get("contactPhone"),
    notes: formData.get("notes") ?? "",
  });
  const parsedPassengers = passengers.map((row) =>
    passengerSchema.safeParse({
      type: row.type,
      firstName: (row.first ?? "").trim(),
      lastName: (row.last ?? "").trim(),
      passportNumber: (row.passport ?? "").trim(),
    }),
  );

  if (!parsed.success) {
    return { error: "Please complete the required fields.", fieldErrors: {} };
  }
  const invalidPax = parsedPassengers.find((result) => !result.success);
  if (invalidPax) {
    return {
      error: "Please fill in every passenger's first and last name.",
    };
  }

  const validPassengers = parsedPassengers.map((result) => result.data!);

  // Server-side consistency: passenger counts must match the booking.
  const countByType = (type: string) =>
    validPassengers.filter((pax) => pax.type === type).length;
  if (
    countByType("ADULT") !== booking.adults ||
    countByType("CHILD") !== booking.children ||
    countByType("INFANT") !== booking.infants
  ) {
    return {
      error:
        "The number of passengers no longer matches this booking. Please create a new booking.",
    };
  }

  const details = parsed.data;
  await prisma.$transaction([
    prisma.passenger.deleteMany({ where: { bookingId: booking.id } }),
    prisma.passenger.createMany({
      data: validPassengers.map((pax) => ({
        bookingId: booking.id,
        type: pax.type,
        firstName: pax.firstName,
        lastName: pax.lastName,
        passportNumber: pax.passportNumber || null,
      })),
    }),
    prisma.booking.update({
      where: { id: booking.id },
      data: {
        airline: details.airline,
        flightNumber: details.flightNumber,
        contactName: details.contactName,
        contactEmail: details.contactEmail,
        contactPhone: details.contactPhone,
        notes: details.notes || null,
        detailsCompletedAt: new Date(),
      },
    }),
  ]);

  // Re-render the checkout page so it advances to the payment step.
  refresh();

  return { error: null };
}
