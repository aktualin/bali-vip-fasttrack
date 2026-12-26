import { sampleRental } from "../lib/categories";
import type { PrismaClient } from "../lib/generated/prisma/client";
import { seedMediaUrl } from "./seed-media";

const ADDONS: {
  slug: string;
  name: string;
  description: string;
  priceUsd: number;
  pricing: "PER_BOOKING" | "PER_PERSON";
  groupName: string | null;
  sortOrder: number;
}[] = [
  {
    slug: "vip-fasttrack-departure-with-lounge-dps",
    name: "Buggy / golf car to gate",
    description: "Drive straight from the lounge to the aircraft door.",
    priceUsd: 12,
    pricing: "PER_BOOKING",
    groupName: "Other Service",
    sortOrder: 0,
  },
  {
    slug: "vip-fasttrack-departure-with-lounge-dps",
    name: "Extra lounge guest pass",
    description: "Bring one more companion into the lounge per pass.",
    priceUsd: 18,
    pricing: "PER_PERSON",
    groupName: "Other Service",
    sortOrder: 1,
  },
  {
    slug: "vip-fasttrack-departure-with-lounge-dps",
    name: "Flower garland welcome",
    description: "Traditional Balinese garland for each guest at meet-up.",
    priceUsd: 9,
    pricing: "PER_PERSON",
    groupName: "Other Service",
    sortOrder: 2,
  },
  {
    slug: "meet-greet-arrival-with-transfer-dps",
    name: "Child car seat",
    description: "Certified child seat fitted in the transfer vehicle.",
    priceUsd: 5,
    pricing: "PER_BOOKING",
    groupName: "Other Service",
    sortOrder: 0,
  },
  {
    slug: "meet-greet-arrival-with-transfer-dps",
    name: "Extra-luggage vehicle upgrade",
    description: "Swap to a van for more than 4 large suitcases.",
    priceUsd: 20,
    pricing: "PER_BOOKING",
    groupName: "Other Service",
    sortOrder: 1,
  },
  {
    slug: "meet-greet-arrival-with-transfer-dps",
    name: "SIM card setup assist",
    description: "Agent installs and activates an Indonesian eSIM/SIM.",
    priceUsd: 7,
    pricing: "PER_PERSON",
    groupName: "Other Service",
    sortOrder: 2,
  },
  {
    slug: "evoa-registration-assistance-dps",
    name: "Express 24h processing",
    description: "Priority queue with the immigration desk, 24h turnaround.",
    priceUsd: 35,
    pricing: "PER_PERSON",
    groupName: "Other Service",
    sortOrder: 0,
  },
  {
    slug: "evoa-registration-assistance-dps",
    name: "Document pre-check by agent",
    description: "Manual review of passport scans before submission.",
    priceUsd: 10,
    pricing: "PER_BOOKING",
    groupName: "Other Service",
    sortOrder: 1,
  },
  {
    slug: "car-rental-bali-avanza-class",
    name: "Baby car seat",
    description: "Infant seat fitted before pickup (0-3 years).",
    priceUsd: 4,
    pricing: "PER_BOOKING",
    groupName: "Extras",
    sortOrder: 0,
  },
  {
    slug: "car-rental-bali-avanza-class",
    name: "Airport pickup & drop-off",
    description:
      "Driver meets you at Ngurah Rai (DPS) arrivals and returns the car at departure.",
    priceUsd: 12,
    pricing: "PER_BOOKING",
    groupName: "Transport",
    sortOrder: 0,
  },
  {
    slug: "car-rental-bali-innova-premium",
    name: "Baby car seat",
    description: "Infant seat fitted before pickup (0-3 years).",
    priceUsd: 4,
    pricing: "PER_BOOKING",
    groupName: "Extras",
    sortOrder: 0,
  },
  {
    slug: "car-rental-bali-innova-premium",
    name: "Child booster seat",
    description: "Booster seat for children 4-9 years.",
    priceUsd: 3,
    pricing: "PER_BOOKING",
    groupName: "Extras",
    sortOrder: 1,
  },
  {
    slug: "car-rental-bali-elf-long",
    name: "Baby car seat",
    description: "Infant seat fitted before pickup (0-3 years).",
    priceUsd: 4,
    pricing: "PER_BOOKING",
    groupName: "Extras",
    sortOrder: 0,
  },
  {
    slug: "car-rental-bali-hiace-commuter",
    name: "Extra luggage trailer",
    description: "Add-on cargo space for groups travelling with big equipment.",
    priceUsd: 15,
    pricing: "PER_BOOKING",
    groupName: "Extras",
    sortOrder: 0,
  },
];

const zones: [string, number][] = [
  ["Kuta · Tuban · Jimbaran", 13.5],
  ["Legian · Seminyak", 14.85],
  ["Canggu · Kerobokan · Denpasar", 18.9],
  ["Nusa Dua · Uluwatu · Sanur", 16.2],
  ["Mengwi · Ubud · Gianyar", 29.7],
  ["Payangan · Kintamani", 40.5],
  ["Karangasem · Buleleng · Tabanan", 45.9],
];

const trips = [
  {
    category: "CAR_RENTAL",
    slug: sampleRental.slug,
    name: "Bali Car Rental with Driver",
    description:
      "Explore South Bali with a private driver for up to eight hours. Select your pickup address at checkout.",
    priceAdultUsd: 45,
    priceChildUsd: 0,
    photo: "transfer",
    inclusions: [
      "Driver and fuel",
      `One private car for up to ${sampleRental.seats} guests`,
    ],
  },
  {
    category: "TOUR_PACKAGE",
    slug: "ubud-day-tour",
    name: "Ubud Day Tour",
    description:
      "Visit the rice terraces and temples around Ubud on a guided day trip with hotel pickup in South Bali.",
    priceAdultUsd: 55,
    priceChildUsd: 35,
    photo: "bali",
    inclusions: ["Hotel pickup", "Local guide"],
  },
] as const;

// Can run separately on an existing catalog. Preserve operator prices, edits and deactivations.
export async function ensureAddonCatalog(db: PrismaClient) {
  for (const { photo, inclusions, ...trip } of trips) {
    await db.product.upsert({
      where: { slug: trip.slug },
      update: {},
      create: {
        ...trip,
        shortDescription: trip.description,
        locationLabel: "Bali, Indonesia",
        country: "Indonesia",
        inclusions: [...inclusions],
        images: {
          create: { url: seedMediaUrl(`/images/home/${photo}.webp`), alt: trip.name },
        },
      },
    });
  }

  const products = await db.product.findMany({
    select: { id: true, slug: true },
  });
  const rows = [...ADDONS];
  function add(
    slug: string,
    groupName: string,
    name: string,
    priceUsd: number,
    description: string,
    sortOrder: number,
    pricing: "PER_BOOKING" | "PER_PERSON" = "PER_BOOKING",
  ) {
    rows.push({
      slug,
      groupName,
      name,
      priceUsd,
      description,
      sortOrder,
      pricing,
    });
  }
  for (const slug of [
    "fast-track-arrival-dps",
    "fast-track-departure-dps",
    "meet-greet-arrival-dps",
    "meet-greet-departure-dps",
    "meet-greet-lounge-departure-dps",
    "vip-fasttrack-departure-with-lounge-dps",
  ]) {
    zones.forEach(([places, price], index) => {
      add(
        slug,
        "Airport Transfer",
        `Zone ${index + 1} : Car Capacity (1 - 3 pax)`,
        price,
        `${slug.includes("arrival") ? "Destination" : "Pickup"}: ${places}`,
        index,
      );
    });
    if (slug.includes("arrival")) {
      add(
        slug,
        "Visa Service",
        "Tourism Levy Tax",
        10.8,
        "Bali visitor levy assistance for one traveler.",
        20,
      );
      add(
        slug,
        "Visa Service",
        "eVOA Registration Service",
        35.1,
        "Electronic visa on arrival registration for one traveler.",
        21,
      );
    }
    if (slug.startsWith("fast-track")) {
      add(
        slug,
        "Other Service",
        "Police Escort",
        135,
        "Escort assistance for your transfer.",
        30,
      );
      add(
        slug,
        "Other Service",
        "Connecting Flight",
        32.4,
        "Assistance between terminals for a connecting flight.",
        31,
      );
      add(
        slug,
        "Other Service",
        slug.includes("departure") ? "Baby Seat Car" : "Baby Seat",
        13.5,
        "Child seat for the transfer vehicle.",
        32,
      );
    }
  }
  for (const [slug, city, price] of [
    ["meet-greet-departure-international-cgk", "Jakarta", 25],
    ["meet-greet-arrival-international-cgk", "Jakarta", 25],
    ["fasttrack-arrival-assistance-han", "Hanoi", 20],
    ["vip-fasttrack-lounge-departure-bkk", "Bangkok", 25],
    ["meet-greet-arrival-domestic-lbj", "Labuan Bajo", 15],
  ] as const) {
    add(
      slug,
      "Airport Transfer",
      `${city} · Private car (1 - 3 pax)`,
      price,
      `One-way transfer between the airport and central ${city}. Enter your hotel address in the next step.`,
      0,
    );
    add(
      slug,
      "Other Service",
      "Baby Seat",
      5,
      "Child seat for the transfer vehicle.",
      10,
    );
  }
  // Every bookable service carries at least one optional paid add-on
  // (house rule: transport, baby seats, lounge extras, ...).
  for (const slug of [
    "meet-greet-departure-with-transfer-dps",
    "airport-transfer-meet-greet-lounge-dps",
  ]) {
    add(
      slug,
      "Other Service",
      "Child car seat",
      5,
      "Certified child seat fitted in the transfer vehicle.",
      0,
    );
    add(
      slug,
      "Other Service",
      "Extra-luggage vehicle upgrade",
      20,
      "Swap to a van for more than 4 large suitcases.",
      1,
    );
  }
  add(
    "meet-greet-departure-with-transfer-dps",
    "Other Service",
    "Porter assistance",
    8,
    "Porter carries luggage through check-in and security.",
    2,
  );
  add(
    "airport-transfer-meet-greet-lounge-dps",
    "Other Service",
    "Flower garland welcome",
    9,
    "Traditional Balinese garland for each guest at meet-up.",
    2,
    "PER_PERSON",
  );
  for (const slug of ["concordia-lounge-dps", "tujuwan-lounge-dps"]) {
    add(
      slug,
      "Other Service",
      "Extra lounge guest pass",
      18,
      "Bring one more companion into the lounge per pass.",
      0,
      "PER_PERSON",
    );
    add(
      slug,
      "Other Service",
      "Buggy / golf car to gate",
      12,
      "Drive straight from the lounge to the aircraft door.",
      1,
    );
  }
  for (const { slug } of trips) {
    add(
      slug,
      "Transport",
      "Airport pickup",
      13.5,
      "Start at Ngurah Rai Airport instead of your hotel.",
      0,
    );
    add(slug, "Transport", "Baby Seat", 5, "One child seat per unit.", 1);
    if (slug === sampleRental.slug) {
      add(
        slug,
        "Other Service",
        "Extra hour",
        7,
        "Extend the rental by one hour per unit.",
        10,
      );
    } else {
      add(
        slug,
        "Other Service",
        "Lunch",
        12,
        "One local lunch per guest selected.",
        10,
      );
    }
  }

  // MASTER catalog: curated rows are deduped by identity (name+pricing+group+
  // description) into global addon_masters; the slug in each row becomes a
  // PASTE link (product_addons). Re-runs only add what is missing.
  const masterKey = (
    name: string,
    pricing: string,
    groupName: string | null,
    description: string,
  ) => [name, pricing, groupName ?? "", description].join("\u0000");

  const masterByKey = new Map(
    (await db.addonMaster.findMany()).map((m) => [
      masterKey(m.name, m.pricing, m.groupName, m.description ?? ""),
      m,
    ]),
  );

  let createdMasters = 0;
  const paste: { productId: string; masterId: string; sortOrder: number }[] = [];
  for (const row of rows) {
    const product = products.find((p) => p.slug === row.slug);
    if (!product) continue;
    const key = masterKey(row.name, row.pricing, row.groupName, row.description);
    let master = masterByKey.get(key);
    if (!master) {
      master = await db.addonMaster.create({
        data: {
          name: row.name,
          vehicleCapacity: row.groupName === "Airport Transfer" && row.name.includes("(1 - 3 pax)") ? 3 : null,
          description: row.description,
          priceUsd: row.priceUsd,
          pricing: row.pricing,
          groupName: row.groupName,
          sortOrder: row.sortOrder,
        },
      });
      masterByKey.set(key, master);
      createdMasters += 1;
    }
    paste.push({ productId: product.id, masterId: master.id, sortOrder: row.sortOrder });
  }
  if (paste.length) {
    await db.productAddon.createMany({ data: paste, skipDuplicates: true });
  }
  console.log(
    `Catalog: ${createdMasters} new masters, ${paste.length} paste links proposed`,
  );

  await ensureExampleAddons(db);
}

type ExampleAddon = {
  name: string;
  description: string;
  priceUsd: number;
  pricing: "PER_BOOKING" | "PER_PERSON";
  groupName: string;
  sortOrder: number;
};

/** House rule: every bookable product shows at least one priced example add-on. */
const EXAMPLE_ADDONS: Record<string, ExampleAddon[]> = {
  CAR_RENTAL: [
    {
      name: "Baby car seat",
      description: "Infant seat fitted before pickup (0-3 years).",
      priceUsd: 4,
      pricing: "PER_BOOKING",
      groupName: "Extras",
      sortOrder: 0,
    },
    {
      name: "Additional driver",
      description: "A second licensed driver for long-day routes.",
      priceUsd: 15,
      pricing: "PER_BOOKING",
      groupName: "Extras",
      sortOrder: 1,
    },
    {
      name: "Fuel cover",
      description: "Return the car without stopping to refuel.",
      priceUsd: 10,
      pricing: "PER_BOOKING",
      groupName: "Other Service",
      sortOrder: 0,
    },
  ],
  TOUR_PACKAGE: [
    {
      name: "Private group upgrade",
      description: "Move this stop list to a private vehicle and guide.",
      priceUsd: 25,
      pricing: "PER_BOOKING",
      groupName: "Upgrade",
      sortOrder: 0,
    },
    {
      name: "Photo & video package",
      description: "An on-trip photographer edits a highlight set per person.",
      priceUsd: 20,
      pricing: "PER_PERSON",
      groupName: "Extras",
      sortOrder: 0,
    },
  ],
  ACTIVITY: [
    {
      name: "Gear rental",
      description: "Required gear for this activity, fitted on site.",
      priceUsd: 10,
      pricing: "PER_PERSON",
      groupName: "Extras",
      sortOrder: 0,
    },
  ],
  AIRPORT_SERVICE: [
    {
      name: "Porter assistance",
      description: "Porter carries luggage through check-in and security.",
      priceUsd: 8,
      pricing: "PER_BOOKING",
      groupName: "Other Service",
      sortOrder: 90,
    },
  ],
};

/**
 * Backfill example add-ons for products the curated catalog above misses
 * (e.g. the 21-car fleet only covered 5 slugs). Idempotent: products that
 * already have at least one add-on are skipped.
 */
export async function ensureExampleAddons(db: PrismaClient) {
  const key = (name: string, pricing: string, groupName: string, description: string) =>
    [name, pricing, groupName, description].join("\u0000");
  const masterByKey = new Map(
    (await db.addonMaster.findMany()).map((m) => [
      key(m.name, m.pricing, m.groupName ?? "", m.description ?? ""),
      m,
    ]),
  );
  const ensureMaster = async (example: ExampleAddon) => {
    const k = key(example.name, example.pricing, example.groupName, example.description);
    const found = masterByKey.get(k);
    if (found) return found;
    const created = await db.addonMaster.create({
      data: {
        name: example.name,
        description: example.description,
        priceUsd: example.priceUsd,
        pricing: example.pricing,
        groupName: example.groupName,
        sortOrder: example.sortOrder,
      },
    });
    masterByKey.set(k, created);
    return created;
  };

  const products = await db.product.findMany({
    where: { addons: { none: {} } },
    select: { id: true, category: true },
  });
  const paste: { productId: string; masterId: string; sortOrder: number }[] = [];
  for (const product of products) {
    const examples = EXAMPLE_ADDONS[product.category] ?? EXAMPLE_ADDONS.AIRPORT_SERVICE;
    for (const example of examples) {
      const master = await ensureMaster(example);
      paste.push({ productId: product.id, masterId: master.id, sortOrder: example.sortOrder });
    }
  }
  if (paste.length) {
    await db.productAddon.createMany({ data: paste, skipDuplicates: true });
  }
  console.log(`Example add-ons pasted onto ${products.length} products without any`);
}
