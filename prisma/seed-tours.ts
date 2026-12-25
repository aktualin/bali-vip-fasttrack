import type { PrismaClient } from "../lib/generated/prisma/client";
import { seedMediaUrl } from "./seed-media";

/**
 * Tour-package catalog seed (tondest-style flow): Product rows with category
 * TOUR_PACKAGE plus the 1-1 TourPackageInfo extension (destination, duration,
 * highlights, itinerary stops, group-size price tiers). Idempotent: products
 * are upserted by slug, itinerary stops and tiers are replaced on re-run so
 * edits here land without a manual cleanup.
 */

type TourSeed = {
  slug: string;
  name: string;
  destination: string;
  country: string;
  durationDays: number;
  nights: number;
  packageTag: string;
  priceAdultUsd: number;
  priceChildUsd: number;
  minAdvanceHours: number;
  shortDescription: string;
  description: string;
  highlights: string[];
  inclusions: string[];
  exclusions: string[];
  importantInfo: string[];
  termsAndConditions?: string;
  images: string[];
  stops: { day: number; name: string; description: string; tags: string[] }[];
  tiers?: { pax: number; pricePerPaxUsd: number }[];
  isFeatured?: boolean;
  sortOrder: number;
};

const TOURS: TourSeed[] = [
  {
    slug: "best-of-ubud-private-day-tour",
    name: "Best of Ubud Private Day Tour",
    destination: "Bali",
    country: "Indonesia",
    durationDays: 1,
    nights: 0,
    packageTag: "ALL-IN",
    priceAdultUsd: 47.25,
    priceChildUsd: 47.25,
    minAdvanceHours: 48,
    shortDescription:
      "Monkey Forest, Tirta Empul, Tegalalang terraces and Tegenungan waterfall in one private day.",
    description:
      "Explore the very best of Ubud in one day with a private tour that combines Bali's nature, culture and history. Begin with a playful encounter among hundreds of long-tailed macaques at the Sacred Monkey Forest, feel the spiritual atmosphere of Tirta Empul's holy springs, then admire the iconic green panorama of the Tegalalang Rice Terraces. Continue to Tegenungan Waterfall for a refreshing swim and uncover ancient carvings at Goa Gajah. Private transportation, an English-speaking driver and hotel pick-up and drop-off are included, so all you need to bring is a sense of adventure.",
    highlights: [
      "🐒 Ubud Sacred Monkey Forest",
      "💧 Purification ritual at Tirta Empul",
      "🌾 Tegalalang Rice Terraces",
      "🏊 Swimming at Tegenungan Waterfall",
      "🗿 Ancient carvings of Goa Gajah",
    ],
    inclusions: [
      "Hotel or port pickup and drop-off",
      "Private transportation",
      "English-speaking driver",
      "Local tax",
    ],
    exclusions: ["Food, beverage, and personal expenses"],
    importantInfo: [
      "Pick-up starts between 08:00 and 09:00 from Ubud, Sanur, Kuta and Seminyak.",
      "Bring swimwear and a change of clothes for the waterfall stop.",
    ],
    images: [
      "/images/tours/ubud-day-1.svg|Sacred Monkey Forest Ubud",
      "/images/tours/ubud-day-2.svg|Tegalalang rice terraces",
      "/images/tours/ubud-day-3.svg|Tegenungan waterfall",
    ],
    stops: [
      {
        day: 1,
        name: "Sacred Monkey Forest Sanctuary",
        description:
          "A revered wildlife reserve and temple complex in Ubud, home to over 700 long-tailed macaques.",
        tags: ["Admission Ticket Included"],
      },
      {
        day: 1,
        name: "Tirta Empul Temple",
        description:
          "A Hindu temple known for its sacred spring water, used for purification rituals for over a thousand years.",
        tags: ["Admission Ticket Included"],
      },
      {
        day: 1,
        name: "Tegalalang Rice Terrace",
        description:
          "Picturesque cascading rice paddies carved into the contours of the land north of Ubud.",
        tags: ["Admission Ticket Included"],
      },
      {
        day: 1,
        name: "Tegenungan Waterfall",
        description:
          "A jungle waterfall with a cool natural pool at its base — perfect for a swim and photographs.",
        tags: ["Admission Ticket Included"],
      },
      {
        day: 1,
        name: "Elephant Cave (Goa Gajah)",
        description:
          "An 11th-century cave temple renowned for its intricate carvings and archaeological heritage.",
        tags: ["Admission Ticket Included"],
      },
    ],
    isFeatured: true,
    sortOrder: 1,
  },
  {
    slug: "bali-tour-package-4d3n-all-inclusive",
    name: "Bali Tour Package 4D3N — All Inclusive",
    destination: "Bali",
    country: "Indonesia",
    durationDays: 4,
    nights: 3,
    packageTag: "ALL-IN",
    priceAdultUsd: 195.75,
    priceChildUsd: 175.0,
    minAdvanceHours: 72,
    shortDescription:
      "Four days of temples, beaches and highlands with hotels, breakfasts and all tickets included.",
    description:
      "The complete Bali introduction: three nights in a comfortable hotel, daily breakfast, a private car for the full itinerary and every entrance ticket taken care of. Day one covers the cultural heart of Ubud, day two the volcanic highlands of Kintamani and a coffee plantation, day three the beaches and clifftop temple of the south, and day four the sacred water temple of Tanah Lot before your drop-off. One price, no surprises.",
    highlights: [
      "🏨 3 nights hotel with daily breakfast",
      "🌋 Kintamani volcano viewpoint",
      "🛕 Uluwatu clifftop temple at sunset",
      "🌊 Tanah Lot sea temple",
      "🚗 Private car for the whole itinerary",
    ],
    inclusions: [
      "3 nights hotel stay (3-star or similar, twin share)",
      "Daily breakfast at the hotel",
      "Private car with driver for the full itinerary",
      "All entrance tickets per itinerary",
      "Airport pickup and drop-off",
    ],
    exclusions: [
      "Lunch and dinner unless stated",
      "Personal expenses and laundry",
      "Tips for driver and guide",
    ],
    importantInfo: [
      "Hotel name is confirmed on your voucher after payment.",
      "Itinerary order may swap to follow tide and sunset times at Tanah Lot and Uluwatu.",
    ],
    termsAndConditions:
      "By placing an order you accept the tour terms: hotels are confirmed subject to availability at booking time; unused services are non-refundable; cancellations more than 7 days before departure receive a full refund less gateway fees, inside 7 days a 50% refund, and inside 48 hours no refund.",
    images: [
      "/images/tours/bali-4d3n-1.svg|Bali 4D3N all inclusive package",
      "/images/tours/bali-4d3n-2.svg|Uluwatu beach and temple",
    ],
    stops: [
      {
        day: 1,
        name: "Arrival & Ubud culture",
        description:
          "Airport pick-up, check-in, then the Monkey Forest, Ubud market and a welcome dinner in town.",
        tags: ["Hotel", "Admission Ticket Included"],
      },
      {
        day: 2,
        name: "Kintamani highlands",
        description:
          "Batur volcano viewpoint, a coffee plantation tasting and the Tirta Gangga water palace.",
        tags: ["Hotel", "Admission Ticket Included"],
      },
      {
        day: 3,
        name: "South beaches & Uluwatu",
        description:
          "Melasti beach, Padang-Padang, then Uluwatu temple at sunset with the Kecak fire dance.",
        tags: ["Hotel", "Admission Ticket Included"],
      },
      {
        day: 4,
        name: "Tanah Lot & departure",
        description:
          "Tanah Lot sea temple in the morning, souvenir stop, then airport drop-off.",
        tags: ["Admission Ticket Included"],
      },
    ],
    sortOrder: 2,
  },
  {
    slug: "komodo-sailing-labuan-bajo-3d2n",
    name: "Komodo Sailing Adventure Labuan Bajo 3D2N",
    destination: "Labuan Bajo",
    country: "Indonesia",
    durationDays: 3,
    nights: 2,
    packageTag: "ALL-IN",
    priceAdultUsd: 289.0,
    priceChildUsd: 245.0,
    minAdvanceHours: 96,
    shortDescription:
      "Liveaboard sailing to Komodo dragons, Padar viewpoint and Pink Beach with all meals on board.",
    description:
      "Sail the Komodo National Park on a shared liveaboard: trek Rinca Island for the dragons, climb the Padar viewpoint at sunrise, snorkel Pink Beach and Manta Point, and sleep under a deck of stars. Two nights on the boat with all meals, a two-night cabin, national park fees and transfers in Labuan Bajo are included in one price.",
    highlights: [
      "🐉 Komodo dragons on Rinca Island",
      "⛰️ Padar Island sunrise viewpoint",
      "🏖️ Pink Beach snorkelling",
      "🛥️ 2 nights liveaboard cabin",
    ],
    inclusions: [
      "2 nights cabin on the sailing boat",
      "All meals on board (3x daily)",
      "Komodo National Park entrance fees",
      "Snorkelling gear and guide",
      "Labuan Bajo hotel and airport transfers",
    ],
    exclusions: [
      "Flights to Labuan Bajo",
      "Alcoholic drinks",
      "Tips for the crew",
    ],
    importantInfo: [
      "Sailing dates follow the weekly shared-trip schedule.",
      "The itinerary changes with weather and ranger availability.",
    ],
    termsAndConditions:
      "By placing an order you accept the sailing terms: trips run on a shared weekly schedule; a booking may be moved to the next departure if the minimum group size is not met, with a full refund on request.",
    images: [
      "/images/tours/bajo-3d2n-1.svg|Komodo dragon Rinca Island",
      "/images/tours/bajo-3d2n-2.svg|Padar island viewpoint",
    ],
    stops: [
      {
        day: 1,
        name: "Sail to Rinca & Kalong",
        description:
          "Board at noon, trek Rinca for the dragons, sunset at Kalong bat island.",
        tags: ["Boat", "Admission Ticket Included"],
      },
      {
        day: 2,
        name: "Padar, Pink Beach & Manta Point",
        description:
          "Sunrise hike on Padar, snorkel Pink Beach and Manta Point, night at Gili Lawa.",
        tags: ["Boat", "Admission Ticket Included"],
      },
      {
        day: 3,
        name: "Kelor & return",
        description:
          "Morning swim at Kelor sandbar, sail back and transfer to your hotel or airport.",
        tags: ["Admission Ticket Included"],
      },
    ],
    sortOrder: 3,
  },
  {
    slug: "tokyo-family-holiday-6d5n",
    name: "Tokyo Family Holiday 6D5N",
    destination: "Tokyo",
    country: "Japan",
    durationDays: 6,
    nights: 5,
    packageTag: "ALL-IN",
    priceAdultUsd: 2100,
    priceChildUsd: 2100,
    minAdvanceHours: 336,
    shortDescription:
      "Private car and guide from Asakusa to Disneyland and Mt Fuji — priced per person by group size.",
    description:
      "Make the family Japan dream real: traditional Asakusa, photos under Tokyo Skytree, pandas and trains at Ueno Zoo, a full day at Tokyo Disneyland, then the Fuji five lakes with Oishi Park and Oshino Hakkai, and a finale of Odaiba, Shibuya and the Pokémon Center. Five nights in a 3-star hotel, private car, meals per itinerary, Disneyland and Ueno Zoo tickets, travel insurance and Narita or Haneda transfers are all in the package. The per-person price drops as your group grows — see the price-by-group-size table.",
    highlights: [
      "🏯 Traditional Asakusa walk",
      "🗼 Photos at Tokyo Skytree",
      "🎢 Full day Tokyo Disneyland",
      "🗻 Mt Fuji from Lake Kawaguchiko",
      "🌉 Rainbow Bridge at Odaiba",
    ],
    inclusions: [
      "5 nights 3-star hotel (twin share, family room on request)",
      "Private car with driver-guide for the itinerary",
      "Meals as per itinerary (5 breakfasts, 3 lunches, 2 dinners)",
      "Tokyo Disneyland and Ueno Zoo entrance tickets",
      "Travel insurance and Narita/Haneda airport transfers",
    ],
    exclusions: [
      "International flights and Japan visa",
      "Meals not mentioned in the itinerary",
      "Personal expenses and shopping",
    ],
    importantInfo: [
      "Passport must be valid for the whole stay.",
      "Disneyland day is fixed to day 4 and cannot be swapped after tickets are issued.",
    ],
    termsAndConditions:
      "By placing an order you are deemed to accept the terms & conditions: the per-person price follows the group-size table at booking time; hotel and Disneyland tickets are non-refundable once issued; schedule changes requested inside 14 days of departure may incur supplier fees.",
    images: [
      "/images/tours/tokyo-6d5n-1.svg|Tokyo family holiday",
      "/images/tours/tokyo-6d5n-2.svg|Mount Fuji and lake Kawaguchiko",
      "/images/tours/tokyo-6d5n-3.svg|Tokyo Disneyland",
    ],
    stops: [
      {
        day: 1,
        name: "Arrival in Tokyo",
        description:
          "Land at Narita or Haneda, private transfer and hotel check-in. Free time.",
        tags: ["Hotel"],
      },
      {
        day: 2,
        name: "Asakusa, Skytree & Ueno",
        description:
          "Senso-ji temple, Nakamise street, Tokyo Skytree photo stop, Ueno Zoo and Ameyoko market.",
        tags: ["Hotel", "Admission Ticket Included"],
      },
      {
        day: 3,
        name: "Mt Fuji day",
        description:
          "Lake Kawaguchiko, Oishi Park, Oshino Hakkai village and Gotemba outlet shopping.",
        tags: ["Hotel"],
      },
      {
        day: 4,
        name: "Tokyo Disneyland",
        description:
          "Full day at the park: parades, character meets and the evening fireworks.",
        tags: ["Hotel", "Admission Ticket Included"],
      },
      {
        day: 5,
        name: "Odaiba, Shibuya & Pokémon Center",
        description:
          "Rainbow Bridge views, DiverCity, Shibuya crossing and the Pokémon Center.",
        tags: ["Hotel"],
      },
      {
        day: 6,
        name: "Departure",
        description: "Free morning, then private transfer to Narita or Haneda.",
        tags: [],
      },
    ],
    tiers: [
      { pax: 2, pricePerPaxUsd: 2100 },
      { pax: 3, pricePerPaxUsd: 1690 },
      { pax: 4, pricePerPaxUsd: 1285 },
      { pax: 5, pricePerPaxUsd: 1195 },
      { pax: 6, pricePerPaxUsd: 1030 },
    ],
    isFeatured: true,
    sortOrder: 4,
  },
];

export async function seedTours(prisma: PrismaClient) {
  let created = 0;
  for (const tour of TOURS) {
    const images = tour.images.map((entry, index) => {
      const [url, ...altParts] = entry.split("|");
      return { url: seedMediaUrl(url.trim()), alt: altParts.join("|").trim() || null, order: index };
    });

    const product = await prisma.product.upsert({
      where: { slug: tour.slug },
      update: {
        name: tour.name,
        category: "TOUR_PACKAGE",
        shortDescription: tour.shortDescription,
        description: tour.description,
        country: tour.country,
        locationLabel: `${tour.destination}, ${tour.country}`,
        priceAdultUsd: tour.priceAdultUsd,
        priceChildUsd: tour.priceChildUsd,
        priceInfantUsd: 0,
        minAdvanceHours: tour.minAdvanceHours,
        inclusions: tour.inclusions,
        exclusions: tour.exclusions,
        importantInfo: tour.importantInfo,
        isFeatured: tour.isFeatured ?? false,
        sortOrder: tour.sortOrder,
        isActive: true,
      },
      create: {
        slug: tour.slug,
        category: "TOUR_PACKAGE",
        name: tour.name,
        shortDescription: tour.shortDescription,
        description: tour.description,
        country: tour.country,
        locationLabel: `${tour.destination}, ${tour.country}`,
        priceAdultUsd: tour.priceAdultUsd,
        priceChildUsd: tour.priceChildUsd,
        priceInfantUsd: 0,
        minAdvanceHours: tour.minAdvanceHours,
        inclusions: tour.inclusions,
        exclusions: tour.exclusions,
        importantInfo: tour.importantInfo,
        isFeatured: tour.isFeatured ?? false,
        sortOrder: tour.sortOrder,
        isActive: true,
        images: { create: images },
      },
    });

    // Images only ride along on create; keep them fresh on re-runs.
    const imageCount = await prisma.productImage.count({
      where: { productId: product.id },
    });
    if (!imageCount) {
      await prisma.productImage.createMany({
        data: images.map((image) => ({ ...image, productId: product.id })),
      });
    }

    await prisma.tourPackageInfo.upsert({
      where: { productId: product.id },
      update: {
        destination: tour.destination,
        durationDays: tour.durationDays,
        nights: tour.nights,
        packageTag: tour.packageTag,
        highlights: tour.highlights,
        termsAndConditions: tour.termsAndConditions ?? null,
      },
      create: {
        productId: product.id,
        destination: tour.destination,
        durationDays: tour.durationDays,
        nights: tour.nights,
        packageTag: tour.packageTag,
        highlights: tour.highlights,
        termsAndConditions: tour.termsAndConditions ?? null,
      },
    });

    await prisma.tourItineraryStop.deleteMany({
      where: { tourInfoId: product.id },
    });
    await prisma.tourItineraryStop.createMany({
      data: tour.stops.map((stop, index) => ({
        tourInfoId: product.id,
        day: stop.day,
        name: stop.name,
        description: stop.description,
        tags: stop.tags,
        sortOrder: index,
      })),
    });

    await prisma.tourPriceTier.deleteMany({ where: { tourInfoId: product.id } });
    if (tour.tiers?.length) {
      await prisma.tourPriceTier.createMany({
        data: tour.tiers.map((tier) => ({
          tourInfoId: product.id,
          pax: tier.pax,
          pricePerPaxUsd: tier.pricePerPaxUsd,
        })),
      });
    }
    created += 1;
  }
  console.log(`Seeded ${created} tour packages`);
}
