import { z } from "zod";

export const transferGroup = "Airport Transfer";
export const registrationUrl = "https://allindonesia.imigrasi.go.id/";

function defineArrival(vip: boolean) {
  const meetingPoint = vip
    ? "Look for your name on a sign at the end of the aerobridge or in the arrivals hall."
    : "Meet your assistant at the end of the aerobridge.";
  const steps = [
    meetingPoint,
    "Your assistant will guide you to the Visa on Arrival counter if needed.",
    ...(vip
      ? [
          "Use the VIP immigration lane, subject to airport and immigration rules.",
        ]
      : [
          "Proceed through regular immigration.",
          "Meet your assistant again near baggage claim.",
        ]),
    "Your assistant will help you collect your luggage.",
    "Walk together to the terminal exit to meet your driver or representative.",
  ];
  return {
    slug: vip ? "fast-track-arrival-dps" : "meet-greet-arrival-dps",
    name: vip ? "Bali Arrival Express" : "Bali Easy Arrival",
    badge: vip ? "VIP Fast Track" : "Meet & Greet",
    shortDescription: vip ? "VIP Assistance" : "Meet & Greet Assistance",
    serviceType: vip ? ("FAST_TRACK" as const) : ("MEET_GREET" as const),
    serviceDirection: "ARRIVAL" as const,
    immigrationLane: vip ? ("VIP" as const) : ("REGULAR" as const),
    includesSignboard: vip,
    includesPorter: false,
    includesTransfer: false,
    includesVisaFee: false,
    includesLounge: false,
    meetingPoint,
    steps,
    description: vip
      ? "Meet your personal assistant on arrival in Bali. Follow their guidance through the VIP immigration lane, collect your bags and find your driver at the terminal exit."
      : "Get a personal welcome on arrival in Bali and guidance to regular immigration. Your assistant will meet you again near baggage claim and escort you to your driver.",
    inclusions: [
      "Personal welcome on arrival",
      ...(vip ? ["Personal name sign"] : []),
      "Directions to the Visa on Arrival counter if needed",
      ...(vip
        ? ["VIP immigration lane access"]
        : ["Guidance to regular immigration", "Reunion near baggage claim"]),
      "Help collecting luggage",
      "Escort to the terminal exit",
      "Help finding your driver or representative",
    ],
    exclusions: [
      ...(!vip ? ["VIP or fast track immigration"] : []),
      "Visa on Arrival fees",
      "Immigration and government fees",
      "Porter services",
      "Extra baggage handling",
      "Airport transportation",
      "Personal expenses",
      "Other unspecified services",
    ],
    importantInfo: [
      "Contact the reservations team immediately if you cannot find your assistant.",
      "Immigration processing times vary. Contact reservations if your flight is delayed.",
      "Your assistant helps you locate and collect bags. Carrying luggage is a separate porter service.",
      "Airport transfer is a paid extra. If you do not attend the scheduled meeting, the booking is treated as a no-show without a refund.",
    ],
  };
}

export const arrivals = [defineArrival(true), defineArrival(false)];
export type Arrival = (typeof arrivals)[number];

export function arrivalFor(slug: string) {
  return arrivals.find((service) => service.slug === slug);
}

export function productContent(service: Arrival) {
  const {
    name,
    badge,
    shortDescription,
    description,
    inclusions,
    exclusions,
    importantInfo,
    serviceType,
  } = service;
  return {
    name,
    badge,
    shortDescription,
    description,
    inclusions,
    exclusions,
    importantInfo,
    serviceType,
  };
}

export function arrivalSnapshot(service: Arrival) {
  const { slug, immigrationLane, steps, meetingPoint, includesSignboard } =
    service;
  return { slug, immigrationLane, steps, meetingPoint, includesSignboard };
}

const snapshotSchema = z.object({
  slug: z.string(),
  immigrationLane: z.enum(["VIP", "REGULAR"]),
  includesSignboard: z.boolean(),
  steps: z.array(z.string()).min(1),
  meetingPoint: z.string(),
});

export function bookedArrival(booking: {
  arrivalSnapshot: unknown;
  product: { slug: string };
}) {
  const saved = snapshotSchema.safeParse(booking.arrivalSnapshot);
  if (saved.success) {
    const expected = arrivalFor(saved.data.slug);
    if (
      expected &&
      expected.immigrationLane === saved.data.immigrationLane &&
      expected.includesSignboard === saved.data.includesSignboard
    )
      return saved.data;
  }
  return arrivalFor(booking.product.slug);
}

export function parseBaliTime(value: string) {
  const date = new Date(value + ":00+08:00");
  if (
    !Number.isFinite(date.getTime()) ||
    new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 16) !== value
  )
    return null;
  return date;
}

export function withinBookingWindow(
  date: Date,
  hours: number,
  now = Date.now(),
) {
  return date.getTime() > now && date.getTime() >= now + hours * 3600000;
}

// Select the same eligibility fields on every path that sells an Arrival.
export const arrivalProductFields = {
  slug: true,
  category: true,
  isActive: true,
  serviceType: true,
  priceAdultUsd: true,
  priceChildUsd: true,
  priceInfantUsd: true,
  minAdvanceHours: true,
  airport: { select: { code: true } },
} as const;

type ArrivalProduct = {
  slug: string;
  category: string;
  isActive: boolean;
  serviceType: string | null;
  airport: { code: string } | null;
  priceAdultUsd: unknown;
  priceChildUsd: unknown;
  priceInfantUsd: unknown;
};

export function arrivalAvailabilityError(
  product: ArrivalProduct,
  expectedSlug = product.slug,
) {
  const service = arrivalFor(expectedSlug);
  if (!service) return null;
  if (
    !product.isActive ||
    product.slug !== expectedSlug ||
    product.category !== "AIRPORT_SERVICE" ||
    product.airport?.code !== "DPS" ||
    product.serviceType !== service.serviceType
  )
    return "This arrival service is unavailable.";
  const prices = [
    product.priceAdultUsd,
    product.priceChildUsd,
    product.priceInfantUsd,
  ];
  if (
    !(Number(product.priceAdultUsd) > 0) ||
    prices.some(
      (price) =>
        price == null || !Number.isFinite(Number(price)) || Number(price) < 0,
    )
  )
    return "Arrival rates are not yet available.";
  return null;
}

export function hasAirportTransfer(items: { groupName: string | null }[]) {
  return items.some((item) => item.groupName === transferGroup);
}

export function arrivalFormValues(input: {
  includesSignboard: boolean;
  signboardName: unknown;
  passengers: { type: string; fullName: string }[];
  transfer: boolean;
  locationAddress?: string;
  flightNumber: string | null;
  phone: string;
  notes?: string;
}) {
  const locationAddress = input.transfer ? input.locationAddress?.trim() : null;
  if (input.transfer && !locationAddress)
    return { error: "Enter your transfer destination address." };
  if (!/^\d{6,}$/.test(input.phone))
    return { error: "Check your WhatsApp number." };
  if (!input.flightNumber || !/^[A-Z0-9]{2,12}$/.test(input.flightNumber))
    return { error: "Check your arrival flight number." };

  let signboardName = null;
  if (input.includesSignboard) {
    const lead = input.passengers.find((p) => p.type === "ADULT");
    const custom = input.signboardName ?? "";
    if (typeof custom !== "string" || !lead)
      return { error: "Check the name for your arrival sign." };
    signboardName = custom.trim() || lead.fullName.trim();
    if (
      !signboardName ||
      signboardName.length > 120 ||
      /[\r\n]/.test(signboardName)
    )
      return { error: "Check the name for your arrival sign." };
  }
  return {
    data: {
      signboardName,
      specialRequests: input.notes?.trim() || null,
      locationAddress: locationAddress || null,
    },
  };
}

export function arrivalPaymentError(
  booking: Parameters<typeof bookedArrival>[0] & {
    product: ArrivalProduct & { minAdvanceHours: number };
    addons: { groupName: string | null }[];
    serviceDate: Date;
    locationAddress: string | null;
  },
  now = Date.now(),
) {
  const arrival = bookedArrival(booking);
  if (!arrival) return null;
  if (
    !withinBookingWindow(
      booking.serviceDate,
      booking.product.minAdvanceHours,
      now,
    )
  )
    return "The advance booking deadline for this arrival has passed.";
  const unavailable = arrivalAvailabilityError(booking.product, arrival.slug);
  if (unavailable) return unavailable;
  if (hasAirportTransfer(booking.addons) && !booking.locationAddress?.trim())
    return "Enter the transfer destination before paying.";
  return null;
}
