import "dotenv/config";
import { ensureAddonCatalog } from "./addon-catalog";
import { ensureBaliCatalog } from "./bali-catalog";
import { seedTours } from "./seed-tours";
import { seedMediaUrl } from "./seed-media";

import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "bcryptjs";

import { PrismaClient } from "../lib/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const AIRPORTS = [
  { code: "DPS", name: "I Gusti Ngurah Rai International Airport", city: "Bali", country: "Indonesia" },
  { code: "CGK", name: "Soekarno–Hatta International Airport", city: "Jakarta", country: "Indonesia" },
  { code: "LBJ", name: "Komodo Airport", city: "Labuan Bajo", country: "Indonesia" },
  { code: "HAN", name: "Noi Bai International Airport", city: "Hanoi", country: "Vietnam" },
  { code: "SGN", name: "Tan Son Nhat International Airport", city: "Ho Chi Minh City", country: "Vietnam" },
  { code: "BKK", name: "Suvarnabhumi Airport", city: "Bangkok", country: "Thailand" },
  { code: "SIN", name: "Changi Airport", city: "Singapore", country: "Singapore" },
  { code: "KUL", name: "Kuala Lumpur International Airport", city: "Kuala Lumpur", country: "Malaysia" },
];

type SeedProduct = {
  slug: string;
  airportCode: string;
  serviceType: "FAST_TRACK" | "MEET_GREET" | "LOUNGE" | "TRANSFER" | "EVOA" | "BUNDLE";
  name: string;
  badge?: string;
  priceAdultUsd: number;
  priceChildUsd: number;
  priceInfantUsd: number;
  minAdvanceHours?: number;
  shortDescription: string;
  description: string;
  inclusions: string[];
  exclusions: string[];
  importantInfo: string[];
  image: string;
  country: string;
  isFeatured?: boolean;
  sortOrder: number;
};

const PRODUCTS: SeedProduct[] = [
  {
    slug: "vip-fasttrack-departure-with-lounge-dps",
    airportCode: "DPS",
    serviceType: "BUNDLE",
    name: "VIP Fast Track Departure with Lounge — Bali (DPS)",
    badge: "FAST TRACK",
    priceAdultUsd: 81,
    priceChildUsd: 61,
    priceInfantUsd: 0,
    shortDescription:
      "Priority check-in, immigration and security assistance with international lounge access before your flight from Bali.",
    description:
      "Turn the most stressful hour of your trip into the most relaxing one. Our agent meets you at the departure terminal, guides you through a priority lane for check-in, immigration and security, then escorts you to an international lounge where you can eat, shower and unwind until boarding.\n\nThis is our most popular departure service at Ngurah Rai International Airport, ideal for peak-season travel when queues regularly pass two hours.",
    inclusions: [
      "Personal agent meeting you at the departure terminal",
      "Priority assistance through check-in, immigration and security",
      "International lounge access (max 3 hours)",
      " Porter assistance for up to 2 bags per person",
      "24/7 WhatsApp support on the day of travel",
    ],
    exclusions: [
      "Airline tickets and airport taxes",
      "Passport or visa problem resolution",
      "Excess baggage fees",
      "Wheelchair service (arranged by the airline — we assist at the airport)",
    ],
    importantInfo: [
      "Lounge access begins after check-in is completed.",
      "Lounge usage is limited to 3 hours.",
      "Arrive at the terminal at least 3 hours before international departure.",
      "Send your flight number after booking so we can track delays.",
    ],
    image: "/images/products/fasttrack-departure-lounge-dps.svg|VIP fast track departure with lounge at DPS",
    country: "Indonesia",
    isFeatured: true,
    sortOrder: 1,
  },
  {
    slug: "meet-greet-arrival-with-transfer-dps",
    airportCode: "DPS",
    serviceType: "MEET_GREET",
    name: "Meet & Greet Arrival with Transfer — Bali (DPS)",
    priceAdultUsd: 22,
    priceChildUsd: 16,
    priceInfantUsd: 0,
    shortDescription:
      "Our agent meets you at the gate, helps with immigration and baggage, then drives you to your hotel.",
    description:
      "Land, relax and let us handle the airport. A friendly agent waits at the arrival gate with a name board, assists you through immigration and customs, helps collect your baggage, and escorts you to a private air-conditioned car waiting curbside.\n\nThe transfer covers hotels and villas in South Bali (Kuta, Seminyak, Canggu, Sanur, Nusa Dua, Jimbaran, Ubud center).",
    inclusions: [
      "Name-board greeting at the arrival gate",
      "Immigration and customs assistance",
      "Baggage claim help",
      "Private car transfer to South Bali accommodation",
    ],
    exclusions: [
      "Visa on arrival fees (assistance available as add-on service)",
      "Transfer outside South Bali (quote on request)",
      "Extra stops en route",
    ],
    importantInfo: [
      "Share your flight number so we can monitor delays at no cost.",
      "Free waiting time: 90 minutes after landing.",
      "Child seats available on request — note it when booking.",
    ],
    image: "/images/products/meet-greet-arrival-transfer-dps.svg|Meet and greet arrival with transfer at DPS",
    country: "Indonesia",
    isFeatured: true,
    sortOrder: 2,
  },
  {
    slug: "evoa-registration-assistance-dps",
    airportCode: "DPS",
    serviceType: "EVOA",
    name: "e-VOA / Visa on Arrival Assistance — Bali (DPS)",
    priceAdultUsd: 35,
    priceChildUsd: 35,
    priceInfantUsd: 0,
    minAdvanceHours: 48,
    shortDescription:
      "We prepare and submit your electronic Visa on Arrival before you fly, so you walk past the visa queue on arrival.",
    description:
      "Indonesia's electronic Visa on Arrival (e-VOA) saves time at the airport — but only if it is done correctly before you fly. We review your documents, submit the application through the official immigration portal and send you the approved e-VOA, then meet you at the e-VOA lane on arrival.\n\nGovernment visa fees are not included and are quoted per nationality at document review.",
    inclusions: [
      "Document review (passport bio page, return ticket)",
      "e-VOA application submitted on your behalf",
      "Approved e-VOA sent by email before departure",
      "Guidance through the e-VOA lane on arrival",
    ],
    exclusions: [
      "Government visa fee (paid at cost, quoted per nationality)",
      "Passport photos (we advise if needed)",
      "Visa on arrival for non-eligible nationalities",
    ],
    importantInfo: [
      "Passport must be valid for at least 6 months.",
      "Apply at least 48 hours before departure; we recommend 5 working days.",
      "e-VOA is valid for 30 days and extendable once.",
    ],
    image: "/images/products/evoa-registration-dps.svg|eVOA registration assistance at DPS",
    country: "Indonesia",
    sortOrder: 3,
  },
  {
    slug: "meet-greet-departure-international-cgk",
    airportCode: "CGK",
    serviceType: "MEET_GREET",
    name: "Meet & Greet Departure International — Jakarta (CGK)",
    priceAdultUsd: 25,
    priceChildUsd: 18,
    priceInfantUsd: 0,
    shortDescription:
      "Skip the confusion of Terminal 3: an agent guides you from curb to gate at Soekarno–Hatta.",
    description:
      "Soekarno–Hatta is vast and its terminals change airlines often. Our agent meets you at the departure curb of the correct terminal, assists with check-in and baggage drop, and guides you through immigration and security to your gate.\n\nIdeal for first-time visitors, families and anyone connecting between terminals.",
    inclusions: [
      "Curb-side meeting at the correct terminal",
      "Check-in and baggage drop assistance",
      "Immigration and security guidance",
      "Escort to the departure gate",
    ],
    exclusions: [
      "Lounge access (available as upgrade)",
      "Airline tickets and airport taxes",
      "Inter-terminal transfers after security",
    ],
    importantInfo: [
      "Arrive at least 3 hours before international departure.",
      "Confirm your airline's terminal when booking.",
    ],
    image: "/images/products/meet-greet-departure-cgk.svg|Meet and greet departure international at CGK",
    country: "Indonesia",
    sortOrder: 4,
  },
  {
    slug: "meet-greet-arrival-international-cgk",
    airportCode: "CGK",
    serviceType: "MEET_GREET",
    name: "Meet & Greet Arrival International — Jakarta (CGK)",
    priceAdultUsd: 25,
    priceChildUsd: 18,
    priceInfantUsd: 0,
    shortDescription:
      "Gate greeting, immigration assistance and baggage help on arrival in Jakarta.",
    description:
      "After a long flight, the last thing you want is a confusing arrival hall. Our agent meets you at the gate or jetbridge with a name board, walks you through immigration, assists with baggage claim and customs, and escorts you to your driver or meeting point.",
    inclusions: [
      "Name-board greeting at the arrival gate",
      "Immigration queue assistance",
      "Baggage claim and customs guidance",
      "Escort to your driver or meeting point",
    ],
    exclusions: [
      "Airport transfer (available as add-on)",
      "Visa processing fees",
    ],
    importantInfo: [
      "Free waiting time: 90 minutes after landing.",
      "Flight tracking included — delays cost nothing.",
    ],
    image: "/images/products/meet-greet-arrival-cgk.svg|Meet and greet arrival international at CGK",
    country: "Indonesia",
    sortOrder: 5,
  },
  {
    slug: "airport-transfer-meet-greet-lounge-dps",
    airportCode: "DPS",
    serviceType: "BUNDLE",
    name: "Full Service: Transfer + Meet & Greet + Lounge — Bali (DPS)",
    badge: "BEST VALUE",
    priceAdultUsd: 44,
    priceChildUsd: 32,
    priceInfantUsd: 0,
    shortDescription:
      "The complete arrival package: greeting at the gate, fast immigration, baggage help and a private transfer to your hotel.",
    description:
      "Our most complete arrival experience at Ngurah Rai. An agent meets you at the gate, fast-tracks you through immigration, handles baggage formalities, and escorts you to a private car — with lounge access available while you wait if your transfer is delayed.\n\nPerfect for honeymooners, families with young children and anyone who wants zero friction after landing.",
    inclusions: [
      "Gate greeting with name board",
      "Fast-track immigration assistance",
      "Baggage claim and porter help",
      "Private air-conditioned transfer to South Bali",
      "Lounge access if transfer waiting exceeds 60 minutes",
    ],
    exclusions: [
      "Visa on arrival fees",
      "Transfer outside South Bali",
      "Extra stops",
    ],
    importantInfo: [
      "Free waiting time: 90 minutes after landing.",
      "Child seats on request.",
      "Lounge access is conditional on transfer delay.",
    ],
    image: "/images/products/transfer-meet-greet-lounge-dps.svg|Full service transfer meet greet lounge at DPS",
    country: "Indonesia",
    sortOrder: 6,
  },
  {
    slug: "meet-greet-departure-with-transfer-dps",
    airportCode: "DPS",
    serviceType: "BUNDLE",
    name: "Departure Meet & Greet with Hotel Transfer — Bali (DPS)",
    priceAdultUsd: 22,
    priceChildUsd: 16,
    priceInfantUsd: 0,
    shortDescription:
      "Private pick-up from your hotel and an agent who guides you to the gate.",
    description:
      "We pick you up from your South Bali hotel at the right time for your flight, then our departure agent assists with check-in, baggage drop, immigration and security all the way to the gate.\n\nPick-up times are calculated from your flight time with generous buffers for Bali traffic.",
    inclusions: [
      "Private hotel pick-up (South Bali)",
      "Check-in and baggage drop assistance",
      "Immigration and security guidance",
      "Escort to the departure gate",
    ],
    exclusions: [
      "Lounge access (upgrade available)",
      "Pick-up outside South Bali",
    ],
    importantInfo: [
      "Pick-up is 4 hours before international flights, 3 hours domestic.",
      "Share flight number and hotel address after booking.",
    ],
    image: "/images/products/meet-greet-departure-transfer-dps.svg|Departure meet greet with transfer at DPS",
    country: "Indonesia",
    sortOrder: 7,
  },
  {
    slug: "meet-greet-arrival-domestic-lbj",
    airportCode: "LBJ",
    serviceType: "MEET_GREET",
    name: "Meet & Greet Arrival Domestic — Labuan Bajo (LBJ)",
    priceAdultUsd: 16,
    priceChildUsd: 12,
    priceInfantUsd: 0,
    shortDescription:
      "Friendly greeting and assistance at Komodo Airport, gateway to the Komodo National Park.",
    description:
      "Komodo Airport is small but arrivals can bunch up quickly when several flights land together. Our agent meets you at the gate, helps with baggage and connects you with your hotel transfer or tour operator — so your Komodo adventure starts smoothly.",
    inclusions: [
      "Name-board greeting at the arrival gate",
      "Baggage claim assistance",
      "Connection with your transfer or tour operator",
    ],
    exclusions: [
      "Airport transfer (we can quote on request)",
      "Tour arrangements",
    ],
    importantInfo: [
      "Free waiting time: 60 minutes after landing.",
      "Tell us if you continue by boat the same day.",
    ],
    image: "/images/products/meet-greet-arrival-lbj.svg|Meet and greet arrival domestic at LBJ",
    country: "Indonesia",
    sortOrder: 8,
  },
  {
    slug: "fasttrack-arrival-assistance-han",
    airportCode: "HAN",
    serviceType: "FAST_TRACK",
    name: "Fast Track Arrival Assistance — Hanoi (HAN)",
    priceAdultUsd: 28,
    priceChildUsd: 21,
    priceInfantUsd: 0,
    shortDescription:
      "Priority immigration lane and greeting service on arrival in Hanoi, Vietnam.",
    description:
      "Noi Bai's immigration queues are notorious at peak hours. Our agent meets you at the gate and escorts you through the priority lane, then assists with baggage claim and customs so you are out of the airport in a fraction of the normal time.\n\nVietnam entry requirements (visa or e-visa) remain the traveler's responsibility; we advise before you fly.",
    inclusions: [
      "Gate greeting with name board",
      "Priority immigration lane assistance",
      "Baggage claim and customs support",
      "Escort to the arrivals hall exit",
    ],
    exclusions: [
      "Visa / e-visa fees",
      "Airport transfer (quote on request)",
    ],
    importantInfo: [
      "Free waiting time: 90 minutes after landing.",
      "Passport must be valid for at least 6 months.",
    ],
    image: "/images/products/fasttrack-arrival-han.svg|Fast track arrival assistance at HAN",
    country: "Vietnam",
    sortOrder: 9,
  },
  {
    slug: "vip-fasttrack-lounge-departure-bkk",
    airportCode: "BKK",
    serviceType: "BUNDLE",
    name: "VIP Fast Track + Lounge Departure — Bangkok (BKK)",
    badge: "FAST TRACK",
    priceAdultUsd: 45,
    priceChildUsd: 34,
    priceInfantUsd: 0,
    shortDescription:
      "Priority lanes through check-in, immigration and security, plus lounge access at Suvarnabhumi.",
    description:
      "Suvarnabhumi handles over 100 departures an hour at peak. Our agent meets you at the terminal, fast-tracks you through check-in, immigration and security, and settles you into a departure lounge with food, showers and flight views until boarding.",
    inclusions: [
      "Terminal greeting and check-in assistance",
      "Priority immigration and security lanes",
      "Departure lounge access (max 2 hours)",
      "Escort to your gate area",
    ],
    exclusions: [
      "Airline tickets and taxes",
      "Excess baggage fees",
    ],
    importantInfo: [
      "Lounge access begins after security clearance.",
      "Arrive at least 3 hours before departure.",
    ],
    image: "/images/products/fasttrack-lounge-departure-bkk.svg|VIP fast track lounge departure at BKK",
    country: "Thailand",
    sortOrder: 10,
  },
];

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@bali-vip-fasttrack.test";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "Admin123!";
  const passwordHash = await hash(password, 10);

  const admin = await prisma.adminUser.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, name: "Administrator", passwordHash },
    select: { id: true, email: true },
  });
  console.log("Seeded admin user:", admin);
  console.log(`Login at /admin/_/signin with: ${email} / ${password}`);
  return admin;
}

async function seedCatalog() {
  const airports = new Map<string, { id: string }>();
  for (const airport of AIRPORTS) {
    const record = await prisma.airport.upsert({
      where: { code: airport.code },
      update: { name: airport.name, city: airport.city, country: airport.country },
      create: airport,
      select: { id: true },
    });
    airports.set(airport.code, record);
  }
  console.log(`Seeded ${airports.size} airports`);

  for (const product of PRODUCTS) {
    const [imageUrl, ...altParts] = product.image.split("|");
    const airportId = airports.get(product.airportCode)?.id ?? null;
    const airportMeta = AIRPORTS.find((a) => a.code === product.airportCode);
    const locationLabel = airportMeta
      ? `${airportMeta.name}, ${airportMeta.city}, ${airportMeta.country}`
      : "";

    await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        serviceType: product.serviceType,
        name: product.name,
        badge: product.badge ?? null,
        shortDescription: product.shortDescription,
        description: product.description,
        airportId,
        locationLabel,
        country: product.country,
        priceAdultUsd: product.priceAdultUsd,
        priceChildUsd: product.priceChildUsd,
        priceInfantUsd: product.priceInfantUsd,
        minAdvanceHours: product.minAdvanceHours ?? 3,
        inclusions: product.inclusions,
        exclusions: product.exclusions,
        importantInfo: product.importantInfo,
        isFeatured: product.isFeatured ?? false,
        sortOrder: product.sortOrder,
        isActive: true,
      },
      create: {
        slug: product.slug,
        category: "AIRPORT_SERVICE",
        serviceType: product.serviceType,
        name: product.name,
        badge: product.badge ?? null,
        shortDescription: product.shortDescription,
        description: product.description,
        airportId,
        locationLabel,
        country: product.country,
        priceAdultUsd: product.priceAdultUsd,
        priceChildUsd: product.priceChildUsd,
        priceInfantUsd: product.priceInfantUsd,
        minAdvanceHours: product.minAdvanceHours ?? 3,
        inclusions: product.inclusions,
        exclusions: product.exclusions,
        importantInfo: product.importantInfo,
        isFeatured: product.isFeatured ?? false,
        sortOrder: product.sortOrder,
        isActive: true,
        images: {
          create: [{ url: seedMediaUrl(imageUrl.trim()), alt: altParts.join("|").trim() || null, order: 0 }],
        },
      },
    });
  }
  console.log(`Seeded ${PRODUCTS.length} products`);
}

async function seedSampleBookings() {
  const existing = await prisma.booking.count();
  if (existing > 0) {
    console.log(`Bookings already present (${existing}) — skipping sample bookings`);
    return;
  }

  const dpsFastTrack = await prisma.product.findUnique({
    where: { slug: "vip-fasttrack-departure-with-lounge-dps" },
  });
  const arrivalTransfer = await prisma.product.findUnique({
    where: { slug: "meet-greet-arrival-with-transfer-dps" },
  });
  if (!dpsFastTrack || !arrivalTransfer) return;

  const serviceDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

  // 1. Paid, waiting for confirmation
  await prisma.booking.create({
    data: {
      code: "BVF-SAMPLE01",
      productId: dpsFastTrack.id,
      productName: dpsFastTrack.name,
      priceAdultUsd: dpsFastTrack.priceAdultUsd,
      priceChildUsd: dpsFastTrack.priceChildUsd,
      priceInfantUsd: dpsFastTrack.priceInfantUsd,
      serviceDate,
      airline: "Garuda Indonesia",
      flightNumber: "GA882",
      contactFirstName: "Michael",
      contactLastName: "Chen",
      contactEmail: "michael.chen@example.com",
      phoneCountryCode: "+65",
      contactPhone: "81234567",
      addonsCompletedAt: new Date(),
      detailsCompletedAt: new Date(),
      adults: 2,
      children: 1,
      infants: 0,
      totalUsd:
        Number(dpsFastTrack.priceAdultUsd) * 2 + Number(dpsFastTrack.priceChildUsd),
      status: "PAYMENT_PAID",
      passengers: {
        create: [
          { type: "ADULT", fullName: "Michael Chen" },
          { type: "ADULT", fullName: "Li Wang" },
          { type: "CHILD", fullName: "Emma Chen" },
        ],
      },
      payments: {
        create: [
          {
            provider: "MIDTRANS",
            orderId: "BVF-SAMPLE01-1",
            status: "PAID",
            amountUsd:
              Number(dpsFastTrack.priceAdultUsd) * 2 +
              Number(dpsFastTrack.priceChildUsd),
            paidAt: new Date(),
          },
        ],
      },
    },
  });

  // 2. Confirmed with voucher
  await prisma.booking.create({
    data: {
      code: "BVF-SAMPLE02",
      productId: arrivalTransfer.id,
      productName: arrivalTransfer.name,
      priceAdultUsd: arrivalTransfer.priceAdultUsd,
      priceChildUsd: arrivalTransfer.priceChildUsd,
      priceInfantUsd: arrivalTransfer.priceInfantUsd,
      serviceDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      airline: "Singapore Airlines",
      flightNumber: "SQ942",
      contactFirstName: "Sarah",
      contactLastName: "Miller",
      contactEmail: "sarah.miller@example.com",
      phoneCountryCode: "+61",
      contactPhone: "412345678",
      addonsCompletedAt: new Date(),
      detailsCompletedAt: new Date(),
      adults: 1,
      children: 0,
      infants: 0,
      totalUsd: Number(arrivalTransfer.priceAdultUsd),
      status: "CONFIRMED",
      voucherCode: "SAMPLEVCH01",
      voucherIssuedAt: new Date(),
      passengers: {
        create: [{ type: "ADULT", fullName: "Sarah Miller" }],
      },
      payments: {
        create: [
          {
            provider: "MIDTRANS",
            orderId: "BVF-SAMPLE02-1",
            status: "PAID",
            amountUsd: Number(arrivalTransfer.priceAdultUsd),
            paidAt: new Date(),
          },
        ],
      },
    },
  });

  // 3. Pending — abandoned checkout
  await prisma.booking.create({
    data: {
      code: "BVF-SAMPLE03",
      productId: dpsFastTrack.id,
      productName: dpsFastTrack.name,
      priceAdultUsd: dpsFastTrack.priceAdultUsd,
      priceChildUsd: dpsFastTrack.priceChildUsd,
      priceInfantUsd: dpsFastTrack.priceInfantUsd,
      serviceDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      adults: 1,
      children: 0,
      infants: 0,
      totalUsd: Number(dpsFastTrack.priceAdultUsd),
      status: "PENDING",
    },
  });

  console.log("Seeded 3 sample bookings");
}

interface SeedCar {
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  /** Destination key — home "Top destinations" tiles + listing Location. */
  city: string;
  /** Sub-area within the city — listing area chips. */
  area: string;
  country: string;
  vehicleClass: string;
  seats: number;
  luggage: number;
  transmission: "AUTOMATIC" | "MANUAL";
  fuel: string;
  amenities: string[];
  selfDriveAvailable: boolean;
  /** Fleet illustration under /images/cars/. */
  image: string;
  packages: {
    name: string;
    driverOption: "WITH_DRIVER" | "SELF_DRIVE";
    hoursPerDay: number;
    perDayUsd: number;
    extraHourUsd: number;
  }[];
}

// Fleet mirrors the reference rental marketplace: six units across four
// vehicle classes in Bali, plus Jakarta, Japan (one car per service area),
// Labuan Bajo and Malang so the home "Top destinations" tiles have data.
const CARS: SeedCar[] = [
  // --- Bali ---------------------------------------------------------------
  {
    slug: "car-rental-bali-avanza-class",
    name: "Avanza / Xenia",
    shortDescription:
      "Economical 7-seat MPV for city trips and family holidays around Bali.",
    description:
      "A practical MPV for family holidays, business trips and everything in between on the Island of the Gods. The cabin seats up to seven passengers with room for luggage, air conditioning and audio for a comfortable ride. Available self-drive for maximum flexibility, or with an experienced local driver for a carefree journey. Suitable for routes to Kuta, Seminyak, Canggu, Ubud, Denpasar, Sanur, Nusa Dua and other Bali destinations.",
    city: "Bali",
    area: "Denpasar",
    country: "Indonesia",
    vehicleClass: "MPV",
    seats: 7,
    luggage: 4,
    transmission: "MANUAL",
    fuel: "Petrol",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: true,
    image: "mpv-silver.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 10, perDayUsd: 21, extraHourUsd: 2.1 },
      { name: "Half Day", driverOption: "WITH_DRIVER", hoursPerDay: 6, perDayUsd: 18, extraHourUsd: 2 },
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 16, extraHourUsd: 1.5 },
    ],
  },
  {
    slug: "car-rental-bali-xpander-cross",
    name: "Xpander Cross",
    shortDescription:
      "Automatic crossover MPV with a tall, comfortable ride for south Bali.",
    description:
      "A crossover-styled MPV with automatic transmission, a high driving position and a quiet cabin for seven. A comfortable pick for Canggu, Seminyak and airport runs, self-drive or with a driver.",
    city: "Bali",
    area: "Canggu",
    country: "Indonesia",
    vehicleClass: "MPV",
    seats: 7,
    luggage: 4,
    transmission: "AUTOMATIC",
    fuel: "Petrol",
    amenities: ["AC", "Audio", "USB charging"],
    selfDriveAvailable: true,
    image: "mpv-grey.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 10, perDayUsd: 24, extraHourUsd: 2.4 },
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 19, extraHourUsd: 1.9 },
    ],
  },
  {
    slug: "car-rental-bali-innova-premium",
    name: "Innova Reborn",
    shortDescription:
      "Premium 7-seat MPV with captain-grade comfort for longer journeys.",
    description:
      "A step up in comfort: a premium MPV with a quiet cabin, generous legroom and luggage space for seven passengers. Ideal for airport transfers, multi-day tours and business travel. Choose self-drive or a professional driver who knows Bali's routes and timing.",
    city: "Bali",
    area: "Ubud",
    country: "Indonesia",
    vehicleClass: "MPV PREMIUM",
    seats: 7,
    luggage: 4,
    transmission: "MANUAL",
    fuel: "Diesel",
    amenities: ["AC", "Audio", "USB charging"],
    selfDriveAvailable: true,
    image: "mpv-grey.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 10, perDayUsd: 36, extraHourUsd: 3.6 },
      { name: "Half Day", driverOption: "WITH_DRIVER", hoursPerDay: 6, perDayUsd: 30, extraHourUsd: 3 },
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 28, extraHourUsd: 2.5 },
    ],
  },
  {
    slug: "car-rental-bali-alphard-transformer",
    name: "Alphard Transformer",
    shortDescription:
      "Executive luxury van with captain seats, always with a professional driver.",
    description:
      "The flagship of our Bali fleet: a luxury van with reclining captain seats, dual sunroofs and a whisper-quiet hybrid drivetrain. Rented with a uniformed professional driver for weddings, executives and VIP airport transfers.",
    city: "Bali",
    area: "Nusa Dua",
    country: "Indonesia",
    vehicleClass: "MPV PREMIUM",
    seats: 7,
    luggage: 3,
    transmission: "AUTOMATIC",
    fuel: "Hybrid",
    amenities: ["AC", "Audio", "Leather seats", "USB charging"],
    selfDriveAvailable: false,
    image: "mpv-premium-black.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 10, perDayUsd: 95, extraHourUsd: 9.5 },
      { name: "Half Day", driverOption: "WITH_DRIVER", hoursPerDay: 6, perDayUsd: 78, extraHourUsd: 7.8 },
    ],
  },
  {
    slug: "car-rental-bali-hiace-commuter",
    name: "HiAce Commuter",
    shortDescription:
      "15-seat minibus for groups, always with a professional driver.",
    description:
      "A roomy minibus that moves up to fifteen passengers plus luggage in one vehicle — perfect for family groups, retreats and event shuttles. Rented with a professional driver only, with transparent daily rates.",
    city: "Bali",
    area: "Kuta",
    country: "Indonesia",
    vehicleClass: "Minivan",
    seats: 15,
    luggage: 10,
    transmission: "MANUAL",
    fuel: "Diesel",
    amenities: ["AC", "Audio", "Reclining seats"],
    selfDriveAvailable: false,
    image: "minivan-white.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 12, perDayUsd: 59, extraHourUsd: 5.9 },
      { name: "Half Day", driverOption: "WITH_DRIVER", hoursPerDay: 6, perDayUsd: 45, extraHourUsd: 5 },
    ],
  },
  {
    slug: "car-rental-bali-elf-long",
    name: "Elf Long",
    shortDescription:
      "19-seat long-wheelbase minibus for large groups and shuttles.",
    description:
      "The largest vehicle in our Bali fleet: nineteen seats, standing headroom and serious luggage capacity for big groups, wedding parties and daily shuttles. Always rented with a professional driver.",
    city: "Bali",
    area: "Sanur",
    country: "Indonesia",
    vehicleClass: "BUS",
    seats: 19,
    luggage: 12,
    transmission: "MANUAL",
    fuel: "Diesel",
    amenities: ["AC", "Audio", "Reclining seats"],
    selfDriveAvailable: false,
    image: "bus-white.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 12, perDayUsd: 42, extraHourUsd: 4.2 },
      { name: "Half Day", driverOption: "WITH_DRIVER", hoursPerDay: 6, perDayUsd: 34, extraHourUsd: 4 },
    ],
  },
  // --- Jakarta ------------------------------------------------------------
  {
    slug: "car-rental-jakarta-avanza",
    name: "Avanza / Xenia",
    shortDescription:
      "Nimble 7-seat MPV for Jakarta traffic, self-drive or with driver.",
    description:
      "The workhorse of Indonesian cities: compact outside, seven seats inside, and easy to park. A sensible choice for business trips and family weekends around the capital.",
    city: "Jakarta",
    area: "South Jakarta",
    country: "Indonesia",
    vehicleClass: "MPV",
    seats: 7,
    luggage: 4,
    transmission: "MANUAL",
    fuel: "Petrol",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: true,
    image: "mpv-silver.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 10, perDayUsd: 22, extraHourUsd: 2.2 },
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 17, extraHourUsd: 1.7 },
    ],
  },
  {
    slug: "car-rental-jakarta-innova-premium",
    name: "Innova Reborn",
    shortDescription:
      "Automatic premium MPV for executive travel across the capital.",
    description:
      "A quiet, automatic premium MPV for meetings, airport runs and family travel across Jakarta, with room for seven and their luggage.",
    city: "Jakarta",
    area: "Central Jakarta",
    country: "Indonesia",
    vehicleClass: "MPV PREMIUM",
    seats: 7,
    luggage: 4,
    transmission: "AUTOMATIC",
    fuel: "Diesel",
    amenities: ["AC", "Audio", "USB charging"],
    selfDriveAvailable: true,
    image: "mpv-grey.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 10, perDayUsd: 38, extraHourUsd: 3.8 },
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 30, extraHourUsd: 3 },
    ],
  },
  // --- Japan (one car per service area) ------------------------------------
  {
    slug: "car-rental-japan-tokyo-alphard",
    name: "Alphard Executive",
    shortDescription:
      "Luxury hybrid van for Tokyo metropolitan journeys, self-drive or chauffeured.",
    description:
      "A flagship Japanese van with captain seats and a hybrid drivetrain, delivered within the 23 wards. Drive it yourself with an international permit, or take the chauffeured package.",
    city: "Japan",
    area: "Tokyo 23 wards",
    country: "Japan",
    vehicleClass: "MPV PREMIUM",
    seats: 7,
    luggage: 3,
    transmission: "AUTOMATIC",
    fuel: "Hybrid",
    amenities: ["AC", "Audio", "Leather seats"],
    selfDriveAvailable: true,
    image: "mpv-premium-black.svg",
    packages: [
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 38, extraHourUsd: 3.8 },
      { name: "Chauffeured 10h", driverOption: "WITH_DRIVER", hoursPerDay: 10, perDayUsd: 52, extraHourUsd: 5.2 },
    ],
  },
  {
    slug: "car-rental-japan-kyoto-hiace",
    name: "HiAce Commuter",
    shortDescription:
      "Self-drive minivan for temple routes and group day trips from Kyoto.",
    description:
      "A comfortable minivan for groups exploring Kyoto's temples and the surrounding prefecture, with generous luggage space for overnight bags.",
    city: "Japan",
    area: "Kyoto",
    country: "Japan",
    vehicleClass: "Minivan",
    seats: 10,
    luggage: 8,
    transmission: "AUTOMATIC",
    fuel: "Diesel",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: true,
    image: "minivan-white.svg",
    packages: [
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 45, extraHourUsd: 4.5 },
    ],
  },
  {
    slug: "car-rental-japan-osaka-elf",
    name: "Elf Long",
    shortDescription:
      "Chauffeured microbus for Osaka group transfers and event shuttles.",
    description:
      "A nineteen-seat microbus with a professional driver for Osaka group transfers, factory tours and event shuttles. Japanese licensing rules mean this vehicle is always chauffeured.",
    city: "Japan",
    area: "OSAKA",
    country: "Japan",
    vehicleClass: "BUS",
    seats: 19,
    luggage: 12,
    transmission: "MANUAL",
    fuel: "Diesel",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: false,
    image: "bus-white.svg",
    packages: [
      { name: "Chauffeured 12h", driverOption: "WITH_DRIVER", hoursPerDay: 12, perDayUsd: 62, extraHourUsd: 6.2 },
    ],
  },
  {
    slug: "car-rental-japan-kyoto-city-sienta",
    name: "Sienta Compact",
    shortDescription:
      "Compact 5-seat hybrid MPV, easy to park in central Kyoto.",
    description:
      "A compact hybrid MPV that slips into narrow city parking — the cheapest way to keep a car in central Kyoto while you explore.",
    city: "Japan",
    area: "Kyoto City",
    country: "Japan",
    vehicleClass: "MPV",
    seats: 5,
    luggage: 2,
    transmission: "AUTOMATIC",
    fuel: "Hybrid",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: true,
    image: "mpv-silver.svg",
    packages: [
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 21, extraHourUsd: 2.1 },
    ],
  },
  {
    slug: "car-rental-japan-fuji-innova",
    name: "Innova Reborn",
    shortDescription:
      "Premium MPV for Fuji five-lake drives and mountain viewpoints.",
    description:
      "A premium MPV with the torque and comfort for Fuji-area slopes and lakeside roads, delivered to your hotel around the mountain.",
    city: "Japan",
    area: "Fuji",
    country: "Japan",
    vehicleClass: "MPV PREMIUM",
    seats: 7,
    luggage: 4,
    transmission: "AUTOMATIC",
    fuel: "Petrol",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: true,
    image: "mpv-grey.svg",
    packages: [
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 40, extraHourUsd: 4 },
    ],
  },
  {
    slug: "car-rental-japan-osaka-city-hiace",
    name: "HiAce Premio",
    shortDescription:
      "Automatic minivan for Osaka city groups and Kansai airport runs.",
    description:
      "A well-equipped minivan for Osaka groups, with sliding doors and luggage room for Kansai airport transfers and day trips to Nara or Kobe.",
    city: "Japan",
    area: "Osaka City",
    country: "Japan",
    vehicleClass: "Minivan",
    seats: 12,
    luggage: 9,
    transmission: "AUTOMATIC",
    fuel: "Diesel",
    amenities: ["AC", "Audio", "USB charging"],
    selfDriveAvailable: true,
    image: "minivan-white.svg",
    packages: [
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 48, extraHourUsd: 4.8 },
    ],
  },
  {
    slug: "car-rental-japan-sapporo-avanza",
    name: "Avanza / Xenia",
    shortDescription:
      "Budget 7-seat MPV for Sapporo city stays and short hops.",
    description:
      "An affordable seven-seater for Sapporo city stays, with winter-ready tires on request during the snow season.",
    city: "Japan",
    area: "Saporo City",
    country: "Japan",
    vehicleClass: "MPV",
    seats: 7,
    luggage: 4,
    transmission: "MANUAL",
    fuel: "Petrol",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: true,
    image: "mpv-silver.svg",
    packages: [
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 24, extraHourUsd: 2.4 },
    ],
  },
  {
    slug: "car-rental-japan-sapporo-suburbs-elf",
    name: "Elf Long",
    shortDescription:
      "Chauffeured microbus for Sapporo suburbs, ski fields and farm tours.",
    description:
      "A nineteen-seat microbus with driver for Sapporo's outskirts — ski fields in winter, flower farms in summer — where public transport thins out.",
    city: "Japan",
    area: "Sapporo (Luar / Suburbs)",
    country: "Japan",
    vehicleClass: "BUS",
    seats: 19,
    luggage: 12,
    transmission: "MANUAL",
    fuel: "Diesel",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: false,
    image: "bus-white.svg",
    packages: [
      { name: "Chauffeured 12h", driverOption: "WITH_DRIVER", hoursPerDay: 12, perDayUsd: 66, extraHourUsd: 6.6 },
    ],
  },
  // --- Labuan Bajo ----------------------------------------------------------
  {
    slug: "car-rental-labuan-bajo-innova",
    name: "Innova Reborn",
    shortDescription:
      "Premium MPV for Flores overland routes and Komodo trip logistics.",
    description:
      "A premium MPV suited to Flores' climbing roads — the standard choice for overland legs to Komodo National Park boat trips and inland waterfalls.",
    city: "Labuan Bajo",
    area: "Labuan Bajo Town",
    country: "Indonesia",
    vehicleClass: "MPV PREMIUM",
    seats: 7,
    luggage: 4,
    transmission: "MANUAL",
    fuel: "Diesel",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: true,
    image: "mpv-grey.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 10, perDayUsd: 40, extraHourUsd: 4 },
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 32, extraHourUsd: 3.2 },
    ],
  },
  {
    slug: "car-rental-labuan-bajo-hiace",
    name: "HiAce Commuter",
    shortDescription:
      "15-seat minibus for dive groups and Komodo airport transfers.",
    description:
      "A fifteen-seat minibus for dive groups, liveaboard crews and cruise-terminal transfers, with a driver who knows the port timing.",
    city: "Labuan Bajo",
    area: "Komodo Airport",
    country: "Indonesia",
    vehicleClass: "Minivan",
    seats: 15,
    luggage: 10,
    transmission: "MANUAL",
    fuel: "Diesel",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: false,
    image: "minivan-white.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 12, perDayUsd: 62, extraHourUsd: 6.2 },
    ],
  },
  // --- Malang ---------------------------------------------------------------
  {
    slug: "car-rental-malang-jeep-bromo",
    name: "Jeep Willys Open-Top",
    shortDescription:
      "Classic open-top 4x4 for Bromo sunrise convoys, with driver.",
    description:
      "The classic Bromo experience: an open-top 4x4 with a mountain driver for sunrise convoys across the sand sea, including rain covers and blankets.",
    city: "Malang",
    area: "Bromo",
    country: "Indonesia",
    vehicleClass: "JEEP",
    seats: 4,
    luggage: 2,
    transmission: "MANUAL",
    fuel: "Petrol",
    amenities: ["Audio", "Rain cover"],
    selfDriveAvailable: false,
    image: "jeep-yellow.svg",
    packages: [
      { name: "Sunrise Trip", driverOption: "WITH_DRIVER", hoursPerDay: 12, perDayUsd: 55, extraHourUsd: 5.5 },
      { name: "Full Day", driverOption: "WITH_DRIVER", hoursPerDay: 14, perDayUsd: 70, extraHourUsd: 7 },
    ],
  },
  {
    slug: "car-rental-malang-avanza",
    name: "Avanza / Xenia",
    shortDescription:
      "Budget 7-seat MPV for Malang city, Batu and highland tea gardens.",
    description:
      "An economical seven-seater for Malang and Batu highland routes — cool climate, steep streets and plenty of cafes.",
    city: "Malang",
    area: "Malang City",
    country: "Indonesia",
    vehicleClass: "MPV",
    seats: 7,
    luggage: 4,
    transmission: "MANUAL",
    fuel: "Petrol",
    amenities: ["AC", "Audio"],
    selfDriveAvailable: true,
    image: "mpv-silver.svg",
    packages: [
      { name: "Standard", driverOption: "WITH_DRIVER", hoursPerDay: 10, perDayUsd: 20, extraHourUsd: 2 },
      { name: "Self-drive Daily", driverOption: "SELF_DRIVE", hoursPerDay: 24, perDayUsd: 15, extraHourUsd: 1.5 },
    ],
  },
];

async function seedCars() {
  let count = 0;
  for (const car of CARS) {
    const product = await prisma.product.upsert({
      where: { slug: car.slug },
      update: {
        name: car.name,
        shortDescription: car.shortDescription,
        description: car.description,
        category: "CAR_RENTAL",
        serviceType: null,
        badge: car.vehicleClass,
        locationLabel: `${car.area}, ${car.city} — delivery & pickup at your address`,
        country: car.country,
        priceAdultUsd: Math.min(...car.packages.map((p) => p.perDayUsd)),
        minAdvanceHours: 8,
        isActive: true,
      },
      create: {
        slug: car.slug,
        name: car.name,
        shortDescription: car.shortDescription,
        description: car.description,
        category: "CAR_RENTAL",
        badge: car.vehicleClass,
        locationLabel: `${car.area}, ${car.city} — delivery & pickup at your address`,
        country: car.country,
        priceAdultUsd: Math.min(...car.packages.map((p) => p.perDayUsd)),
        priceChildUsd: 0,
        priceInfantUsd: 0,
        minAdvanceHours: 8,
        isActive: true,
      },
    });

    // One deterministic fleet illustration per car (re-seed safe).
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.create({
      data: {
        productId: product.id,
        url: seedMediaUrl(`/images/cars/${car.image}`),
        alt: `${car.name} — ${car.vehicleClass} in ${car.city}`,
        order: 0,
      },
    });

    await prisma.carProfile.upsert({
      where: { productId: product.id },
      update: {
        city: car.city,
        area: car.area,
        vehicleClass: car.vehicleClass,
        seats: car.seats,
        luggage: car.luggage,
        transmission: car.transmission,
        fuel: car.fuel,
        amenities: car.amenities,
        selfDriveAvailable: car.selfDriveAvailable,
      },
      create: {
        productId: product.id,
        city: car.city,
        area: car.area,
        vehicleClass: car.vehicleClass,
        seats: car.seats,
        luggage: car.luggage,
        transmission: car.transmission,
        fuel: car.fuel,
        amenities: car.amenities,
        selfDriveAvailable: car.selfDriveAvailable,
      },
    });

    for (const [index, pkg] of car.packages.entries()) {
      const existing = await prisma.carPackage.findFirst({
        where: { productId: product.id, name: pkg.name, driverOption: pkg.driverOption },
        select: { id: true },
      });
      if (existing) {
        await prisma.carPackage.update({
          where: { id: existing.id },
          data: { ...pkg, isActive: true, sortOrder: index },
        });
      } else {
        await prisma.carPackage.create({
          data: { ...pkg, productId: product.id, isActive: true, sortOrder: index },
        });
      }
    }

    count += 1;
  }
  console.log(`Seeded ${count} car-rental products`);
}

async function main() {
  await seedAdmin();
  await seedCatalog();
  await ensureBaliCatalog(prisma);
  await seedCars();
  await ensureAddonCatalog(prisma);
  await seedTours(prisma);
  await seedSampleBookings();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
