"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { DEFAULT_PHONE_COUNTRY_CODE, PHONE_COUNTRY_CODE_VALUES } from "@/lib/phone-codes";
import { prisma } from "@/lib/prisma";

export interface CheckoutStepState {
  error: string | null;
  fieldErrors?: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Step 1 — Additional Service (tondest-style add-ons with Qty dropdowns)
// ---------------------------------------------------------------------------

export interface AddonSelectionItem {
  addonId: string;
  quantity: number;
}

const addonItemSchema = z.object({
  addonId: z.string().min(1),
  quantity: z.number().int().min(0).max(99),
});

/**
 * Save the "Additional Service" step: replace the booking's add-on
 * snapshots with the chosen quantities and re-price the total server-side
 * (integer cents). Qty 0 removes the row. Only active add-ons of this
 * booking's product are accepted; anything else is rejected, not dropped.
 */
export async function saveAddonSelection(
  code: string,
  items: AddonSelectionItem[],
): Promise<CheckoutStepState> {
  const parsedItems = z.array(addonItemSchema).max(50).safeParse(items);
  if (!parsedItems.success) {
    return { error: "Please check the add-on selection and try again." };
  }

  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      product: { select: { addons: { where: { isActive: true } } } },
    },
  });
  if (!booking) return { error: "Booking not found." };
  if (booking.status !== "PENDING") {
    return { error: "Add-ons can no longer be changed for this booking." };
  }

  const chosen = parsedItems.data.filter((item) => item.quantity > 0);
  const byId = new Map(booking.product.addons.map((addon) => [addon.id, addon]));

  const rows = [];
  let addonCents = 0;
  for (const item of chosen) {
    const addon = byId.get(item.addonId);
    if (!addon) {
      return { error: "One of the selected add-ons is no longer available." };
    }
    if (item.quantity > addon.maxQuantity) {
      return {
        error: `“${addon.name}” allows at most ${addon.maxQuantity} per booking.`,
      };
    }
    addonCents += item.quantity * Math.round(Number(addon.priceUsd) * 100);
    rows.push({
      addonId: addon.id,
      name: addon.name,
      pricing: addon.pricing,
      unitPriceUsd: addon.priceUsd,
      quantity: item.quantity,
    });
  }

  // Base portion is recomputed from the booking's own snapshot prices —
  // never from anything the client sent. Car-rental bookings price the
  // package per day; airport services price per passenger.
  const paxCents = booking.rentalStart
    ? (booking.rentalDays ?? 0) *
      Math.round(Number(booking.rentalPerDayUsd ?? 0) * 100)
    : booking.adults * Math.round(Number(booking.priceAdultUsd) * 100) +
      booking.children * Math.round(Number(booking.priceChildUsd) * 100) +
      booking.infants * Math.round(Number(booking.priceInfantUsd) * 100);

  await prisma.$transaction([
    prisma.bookingAddon.deleteMany({ where: { bookingId: booking.id } }),
    prisma.bookingAddon.createMany({
      data: rows.map((row) => ({ ...row, bookingId: booking.id })),
    }),
    prisma.booking.update({
      where: { id: booking.id },
      data: {
        totalUsd: (paxCents + addonCents) / 100,
        addonsCompletedAt: new Date(),
      },
    }),
  ]);

  refresh();
  return { error: null };
}

/**
 * "← Back to Additional Service" from the Booking Form step: clears the
 * step-1 marker so the wizard shows the add-ons again. Saved details stay
 * intact (the form pre-fills from them).
 */
export async function backToAddons(code: string): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    select: { id: true, status: true },
  });
  if (!booking || booking.status !== "PENDING") return;
  await prisma.booking.update({
    where: { id: booking.id },
    data: { addonsCompletedAt: null },
  });
  refresh();
}

/**
 * "← Back" from the Payment step: clears the details marker so the Booking
 * Form is shown again (values pre-filled). Only while unpaid.
 */
export async function backToDetails(code: string): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    select: { id: true, status: true },
  });
  if (!booking || booking.status !== "PENDING") return;
  await prisma.booking.update({
    where: { id: booking.id },
    data: { detailsCompletedAt: null },
  });
  refresh();
}

// ---------------------------------------------------------------------------
// Step 2 (car rental) — Booker Details
// ---------------------------------------------------------------------------

const rentalDetailsSchema = z.object({
  contactFirstName: z.string().trim().min(1, "Required").max(60),
  contactLastName: z.string().trim().min(1, "Required").max(60),
  contactEmail: z.email("Enter a valid email"),
  phoneCountryCode: z.enum(PHONE_COUNTRY_CODE_VALUES),
  contactPhone: z
    .string()
    .trim()
    .min(6, "Required")
    .max(24)
    .transform((value) => value.replace(/[^\d]/g, "")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  bookingForSelf: z.enum(["true", "false"]).transform((v) => v === "true"),
});

/**
 * Checkout step 2 for car-rental bookings: booker contact details and the
 * "I am the renter / booking for someone else" radio. The rental period and
 * package are fixed at booking creation and are not editable here.
 */
export async function saveRentalDetails(
  code: string,
  _prevState: CheckoutStepState,
  formData: FormData,
): Promise<CheckoutStepState> {
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    select: { id: true, status: true, rentalStart: true },
  });
  if (!booking) return { error: "Booking not found." };
  if (!booking.rentalStart) {
    return { error: "This booking is not a car rental." };
  }
  if (booking.status !== "PENDING") {
    return { error: "These details can no longer be changed." };
  }

  const parsed = rentalDetailsSchema.safeParse({
    contactFirstName: formData.get("contactFirstName"),
    contactLastName: formData.get("contactLastName"),
    contactEmail: formData.get("contactEmail"),
    phoneCountryCode: formData.get("phoneCountryCode") ?? DEFAULT_PHONE_COUNTRY_CODE,
    contactPhone: formData.get("contactPhone"),
    notes: formData.get("notes") ?? "",
    bookingForSelf: formData.get("bookingForSelf") ?? "true",
  });
  if (!parsed.success) {
    return { error: "Please complete the required fields.", fieldErrors: {} };
  }
  const details = parsed.data;

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      contactFirstName: details.contactFirstName,
      contactLastName: details.contactLastName,
      contactEmail: details.contactEmail,
      phoneCountryCode: details.phoneCountryCode,
      contactPhone: details.contactPhone,
      notes: details.notes || null,
      bookingForSelf: details.bookingForSelf,
      detailsCompletedAt: new Date(),
    },
  });

  refresh();
  return { error: null };
}

// ---------------------------------------------------------------------------
// Step 2 — Booking Form (tondest-style: contact, flight, travelers)
// ---------------------------------------------------------------------------

const passengerSchema = z.object({
  type: z.enum(["ADULT", "CHILD", "INFANT"]),
  fullName: z
    .string()
    .trim()
    .min(2, "Required")
    .max(120, "Name looks too long"),
});

const detailsSchema = z.object({
  locationAddress: z.string().trim().max(200).optional().or(z.literal("")),
  airline: z.string().trim().min(2, "Required").max(80),
  flightNumber: z
    .string()
    .trim()
    .min(2, "Required")
    .max(12)
    .transform((value) => value.toUpperCase().replace(/\s+/g, "")),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Required"),
  serviceTime: z.string().regex(/^\d{2}:\d{2}$/, "Required"),
  contactFirstName: z.string().trim().min(1, "Required").max(60),
  contactLastName: z.string().trim().min(1, "Required").max(60),
  contactEmail: z.email("Enter a valid email"),
  phoneCountryCode: z.enum(PHONE_COUNTRY_CODE_VALUES),
  contactPhone: z
    .string()
    .trim()
    .min(6, "Required")
    .max(24)
    .transform((value) => value.replace(/[^\d]/g, "")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  bookingForSelf: z.enum(["true", "false"]).transform((v) => v === "true"),
});

/**
 * Checkout step 2 (Booking Form): save flight/contact/traveler details.
 * Works on the PENDING booking identified by its code; re-submission
 * replaces the passenger set (idempotent form). The service date/time is
 * editable here (tondest-style) and re-validated against minAdvanceHours.
 */
export async function saveBookingDetails(
  code: string,
  _prevState: CheckoutStepState,
  formData: FormData,
): Promise<CheckoutStepState> {
  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    include: { product: { select: { minAdvanceHours: true } } },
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
    locationAddress: formData.get("locationAddress") ?? "",
    airline: formData.get("airline"),
    flightNumber: formData.get("flightNumber"),
    serviceDate: formData.get("serviceDate"),
    serviceTime: formData.get("serviceTime"),
    contactFirstName: formData.get("contactFirstName"),
    contactLastName: formData.get("contactLastName"),
    contactEmail: formData.get("contactEmail"),
    phoneCountryCode: formData.get("phoneCountryCode") ?? DEFAULT_PHONE_COUNTRY_CODE,
    contactPhone: formData.get("contactPhone"),
    notes: formData.get("notes") ?? "",
    bookingForSelf: formData.get("bookingForSelf") ?? "true",
  });
  const parsedPassengers = passengers.map((row) =>
    passengerSchema.safeParse({
      type: row.type,
      fullName: row.name ?? "",
    }),
  );

  if (!parsed.success) {
    return { error: "Please complete the required fields.", fieldErrors: {} };
  }
  const invalidPax = parsedPassengers.find((result) => !result.success);
  if (invalidPax) {
    return {
      error: "Please fill in every traveler's full name (as per ID).",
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
        "The number of travelers no longer matches this booking. Please create a new booking.",
    };
  }

  const details = parsed.data;

  // Re-validate the (possibly edited) service date/time: Bali local time,
  // in the future and respecting the product's lead time — same rules as
  // createBooking.
  const serviceDate = new Date(
    `${details.serviceDate}T${details.serviceTime}:00+08:00`,
  );
  if (Number.isNaN(serviceDate.getTime())) {
    return { error: "Please choose a valid date & time." };
  }
  const earliest = Date.now() + booking.product.minAdvanceHours * 60 * 60 * 1000;
  if (serviceDate.getTime() < earliest) {
    return {
      error: `Please book at least ${booking.product.minAdvanceHours} hours before the service time.`,
    };
  }

  await prisma.$transaction([
    prisma.passenger.deleteMany({ where: { bookingId: booking.id } }),
    prisma.passenger.createMany({
      data: validPassengers.map((pax) => ({
        bookingId: booking.id,
        type: pax.type,
        fullName: pax.fullName,
      })),
    }),
    prisma.booking.update({
      where: { id: booking.id },
      data: {
        serviceDate,
        locationAddress: details.locationAddress || null,
        airline: details.airline,
        flightNumber: details.flightNumber,
        contactFirstName: details.contactFirstName,
        contactLastName: details.contactLastName,
        contactEmail: details.contactEmail,
        phoneCountryCode: details.phoneCountryCode,
        contactPhone: details.contactPhone,
        notes: details.notes || null,
        bookingForSelf: details.bookingForSelf,
        detailsCompletedAt: new Date(),
      },
    }),
  ]);

  // Re-render the checkout page so it advances to the payment step.
  refresh();

  return { error: null };
}
