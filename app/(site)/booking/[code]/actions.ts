"use server";

import {
  bookedArrival,
  parseBaliTime,
  arrivalAvailabilityError,
  arrivalProductFields,
  arrivalFormValues,
  hasAirportTransfer,
  withinBookingWindow,
} from "@/lib/arrival-services";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { bookingPath, paymentsPath } from "@/lib/checkout";
import { releaseAttempt } from "@/lib/payments/settle";
import {
  DEFAULT_PHONE_COUNTRY_CODE,
  PHONE_COUNTRY_CODE_VALUES,
} from "@/lib/phone-codes";
import { activeAddonLinks } from "@/lib/addon-catalog";
import { addonSelectionSchema, quoteBooking } from "@/lib/addon-selection";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { AddonSelectionItem } from "@/lib/booking-pricing";
import { prisma } from "@/lib/prisma";

export interface CheckoutStepState {
  error: string | null;
  fieldErrors?: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Step 1 — Additional Service (tondest-style add-ons with Qty dropdowns)
// ---------------------------------------------------------------------------

// All guest edits must still be possible when the write executes.
const editableBooking = {
  status: "PENDING",
  payments: { none: { status: { in: ["PENDING", "PAID"] } } },
} satisfies Prisma.BookingWhereInput;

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
  const parsedItems = addonSelectionSchema.safeParse(items);
  if (!parsedItems.success) {
    return { error: "Please check the add-on selection and try again." };
  }

  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      product: {
        select: {
          ...arrivalProductFields,
          addons: activeAddonLinks,
        },
      },
      payments: {
        where: { status: { in: ["PENDING", "PAID"] } },
        select: { id: true },
      },
    },
  });
  if (!booking) return { error: "Booking not found." };
  if (
    booking.status !== "PENDING" ||
    booking.payments.length ||
    booking.detailsCompletedAt
  ) {
    return { error: "Add-ons can no longer be changed for this booking." };
  }

  const arrival = bookedArrival(booking);
  const unavailable = arrivalAvailabilityError(booking.product, arrival?.slug);
  if (unavailable) return { error: unavailable };
  const quote = quoteBooking(
    booking.product,
    booking,
    booking,
    parsedItems.data,
    !!arrival,
  );
  if ("error" in quote) return { error: quote.error };

  // Claim the current version before replacing rows, so stale tabs cannot double-charge.
  const saved = await prisma.$transaction(async (tx) => {
    const result = await tx.booking.updateMany({
      where: {
        id: booking.id,
        updatedAt: booking.updatedAt,
        ...editableBooking,
        detailsCompletedAt: null,
      },
      data: {
        totalUsd: quote.totalUsd,
        ...(arrival && !hasAirportTransfer(quote.rows)
          ? { locationAddress: null }
          : {}),
        addonsCompletedAt: new Date(),
      },
    });
    if (!result.count) return false;
    await tx.bookingAddon.deleteMany({ where: { bookingId: booking.id } });
    if (quote.rows.length)
      await tx.bookingAddon.createMany({
        data: quote.rows.map((row) => ({ ...row, bookingId: booking.id })),
      });
    return true;
  });
  if (!saved)
    return { error: "Booking changed. Refresh to review your selection." };

  refresh();
  return { error: null };
}

/**
 * "← Back to Additional Service" from the Booking Form step: clears the
 * step-1 marker so the wizard shows the add-ons again. Saved details stay
 * intact (the form pre-fills from them).
 */
export async function backToAddons(code: string): Promise<void> {
  await prisma.booking.updateMany({
    where: { code: code.toUpperCase(), ...editableBooking },
    data: { addonsCompletedAt: null, detailsCompletedAt: null },
  });
  refresh();
}

/**
 * "← Back" from the Payment step: clears the details marker so the Booking
 * Form is shown again (values pre-filled). Only while unpaid. The form lives
 * at the parent URL, so leaving /booking/[code]/payments is a navigation.
 */
export async function backToDetails(code: string): Promise<void> {
  await prisma.booking.updateMany({
    where: { code: code.toUpperCase(), ...editableBooking },
    data: { detailsCompletedAt: null },
  });
  redirect(bookingPath(code.toUpperCase()));
}

/**
 * "Cancel this order" from the Payment page: guest-initiated cancellation of
 * an unpaid booking. Any live gateway attempt is provably closed first (fail
 * closed — if it cannot be closed we do not cancel), then the booking flips to
 * CANCELLED and the guest lands on the booking page's cancelled notice.
 */
export async function cancelOrder(code: string): Promise<void> {
  const upper = code.toUpperCase();
  const booking = await prisma.booking.findUnique({
    where: { code: upper },
    select: {
      id: true,
      status: true,
      payments: {
        where: { status: "PENDING" },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!booking || booking.status !== "PENDING") {
    redirect(bookingPath(upper));
    return;
  }
  const pending = booking.payments[0];
  if (pending) {
    const released = await releaseAttempt(pending).catch(
      () => "failed" as const,
    );
    if (released === "busy" || released === "failed") {
      redirect(paymentsPath(upper));
      return;
    }
  }
  await prisma.booking.updateMany({
    where: { id: booking.id, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  redirect(bookingPath(upper));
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
    select: { id: true, status: true, rentalStart: true, updatedAt: true },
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
    phoneCountryCode:
      formData.get("phoneCountryCode") ?? DEFAULT_PHONE_COUNTRY_CODE,
    contactPhone: formData.get("contactPhone"),
    notes: formData.get("notes") ?? "",
    bookingForSelf: formData.get("bookingForSelf") ?? "true",
  });
  if (!parsed.success) {
    return { error: "Please complete the required fields.", fieldErrors: {} };
  }
  const details = parsed.data;

  // Same guard as the other checkout writes: no edits while a payment
  // attempt is live, and claim the booking version so a concurrent edit
  // (or an open gateway attempt) fails closed instead of diverging.
  const claimed = await prisma.booking.updateMany({
    where: {
      id: booking.id,
      ...editableBooking,
      updatedAt: booking.updatedAt,
    },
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
  if (claimed.count === 0) {
    return { error: "Booking changed. Refresh and try again." };
  }

  // Advance to the Payment step, which lives at its own URL.
  redirect(paymentsPath(code.toUpperCase()));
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
    include: {
      product: {
        select: {
          ...arrivalProductFields,
          addons: {
            where: { master: { isActive: true } },
            select: { masterId: true },
            take: 1,
          },
        },
      },
      addons: { select: { groupName: true } },
      payments: {
        where: { status: { in: ["PENDING", "PAID"] } },
        select: { id: true },
      },
    },
  });
  if (!booking) return { error: "Booking not found." };
  if (booking.rentalStart) {
    return { error: "Car-rental details are saved through the rental form." };
  }
  if (booking.status !== "PENDING" || booking.payments.length) {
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

  if (
    !booking.addonsCompletedAt &&
    (booking.product.addons.length || booking.addons.length)
  ) {
    return { error: "Review additional services first." };
  }
  const arrival = bookedArrival(booking);
  const unavailable = arrivalAvailabilityError(booking.product, arrival?.slug);
  if (unavailable) return { error: unavailable };
  const airport = booking.product.category === "AIRPORT_SERVICE";
  const schema = airport
    ? detailsSchema
    : detailsSchema.extend({
        airline: z.null(),
        flightNumber: z.null(),
        locationAddress:
          booking.product.category === "ACTIVITY"
            ? detailsSchema.shape.locationAddress
            : z.string().trim().min(1).max(200),
      });
  const parsed = schema.safeParse({
    locationAddress: formData.get("locationAddress") ?? "",
    airline: formData.get("airline"),
    flightNumber: formData.get("flightNumber"),
    serviceDate: formData.get("serviceDate"),
    serviceTime: formData.get("serviceTime"),
    contactFirstName: formData.get("contactFirstName"),
    contactLastName: formData.get("contactLastName"),
    contactEmail: formData.get("contactEmail"),
    phoneCountryCode:
      formData.get("phoneCountryCode") ?? DEFAULT_PHONE_COUNTRY_CODE,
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
  const fields = arrival
    ? arrivalFormValues({
        includesSignboard: arrival.includesSignboard,
        signboardName: formData.get("signboardName"),
        passengers: validPassengers,
        transfer: hasAirportTransfer(booking.addons),
        locationAddress: details.locationAddress,
        phone: details.contactPhone,
        flightNumber: details.flightNumber,
        notes: details.notes,
      })
    : null;
  if (fields?.error) return { error: fields.error };

  // Re-validate the (possibly edited) service date/time: Bali local time,
  // in the future and respecting the product's lead time — same rules as
  // createBooking.
  const serviceDate = parseBaliTime(
    `${details.serviceDate}T${details.serviceTime}`,
  );
  if (!serviceDate) return { error: "Please choose a valid date & time." };
  if (!withinBookingWindow(serviceDate, booking.product.minAdvanceHours)) {
    return {
      error: `Please book at least ${booking.product.minAdvanceHours} hours before the service time.`,
    };
  }

  const saved = await prisma.$transaction(async (tx) => {
    const result = await tx.booking.updateMany({
      where: {
        id: booking.id,
        updatedAt: booking.updatedAt,
        ...editableBooking,
      },
      data: {
        serviceDate,
        ...(fields?.data ?? {
          locationAddress: details.locationAddress || null,
        }),
        airline: details.airline,
        flightNumber: details.flightNumber,
        contactFirstName: details.contactFirstName,
        contactLastName: details.contactLastName,
        contactEmail: details.contactEmail,
        phoneCountryCode: details.phoneCountryCode,
        contactPhone: details.contactPhone,
        notes: arrival ? undefined : details.notes || null,
        bookingForSelf: details.bookingForSelf,
        addonsCompletedAt: booking.addonsCompletedAt ?? new Date(),
        detailsCompletedAt: new Date(),
      },
    });
    if (!result.count) return false;
    await tx.passenger.deleteMany({ where: { bookingId: booking.id } });
    await tx.passenger.createMany({
      data: validPassengers.map((pax) => ({
        bookingId: booking.id,
        type: pax.type,
        fullName: pax.fullName,
      })),
    });
    return true;
  });
  if (!saved) return { error: "Booking changed. Refresh before continuing." };

  // Advance to the Payment step, which lives at its own URL.
  redirect(paymentsPath(booking.code));
}
