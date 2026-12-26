import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { arrivals, productContent } from "../lib/arrival-services";

// Run before the release build so the catalog cache starts with current content.
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function sync() {
  await db.$transaction(async (tx) => {
    for (const service of arrivals) {
      const result = await tx.product.updateMany({
        where: {
          slug: service.slug,
          category: "AIRPORT_SERVICE",
          airport: { code: "DPS" },
        },
        data: productContent(service),
      });
      if (result.count !== 1)
        throw new Error(`Missing DPS service: ${service.slug}`);
    }
  });
}

sync().finally(() => db.$disconnect());
