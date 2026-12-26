import { arrivalFor, productContent } from "../lib/arrival-services";
import { packages, baliAirport } from "../lib/bali-services";
import type { PrismaClient } from "../lib/generated/prisma/client";
import { seedMediaUrl } from "./seed-media";

// Only create missing packages. Never overwrite prices or activation set by the operator.
export async function ensureBaliCatalog(prisma: PrismaClient) {
  const airport = await prisma.airport.upsert({
    where: { code: baliAirport.code },
    update: {},
    create: { ...baliAirport, country: "Indonesia" },
  });
  for (const [index, { service, option, title }] of packages.entries()) {
    const arrival = arrivalFor(option.slug);
    await prisma.product.upsert({
      where: { slug: option.slug },
      update: {},
      create: {
        slug: option.slug,
        name: title,
        badge: service.label,
        serviceType: service.type,
        airportId: airport.id,
        locationLabel: airport.name + ", Bali",
        country: "Indonesia",
        shortDescription: service.description,
        description: option.name + "\n\n" + service.description,
        inclusions: option.steps,
        exclusions: [option.excluded],
        importantInfo: [option.note],
        ...(arrival ? productContent(arrival) : {}),
        priceAdultUsd: 0,
        priceChildUsd: 0,
        priceInfantUsd: 0,
        isActive: true,
        sortOrder: index,
        images: {
          create: {
            url: seedMediaUrl("/images/home/" + option.photo + ".webp"),
            alt: title,
            order: 0,
          },
        },
      },
    });
  }
}
