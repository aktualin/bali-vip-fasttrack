-- CreateTable
CREATE TABLE "tour_package_infos" (
    "productId" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "durationDays" INTEGER NOT NULL DEFAULT 1,
    "nights" INTEGER NOT NULL DEFAULT 0,
    "packageTag" TEXT,
    "highlights" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "termsAndConditions" TEXT,

    CONSTRAINT "tour_package_infos_pkey" PRIMARY KEY ("productId")
);

-- CreateTable
CREATE TABLE "tour_itinerary_stops" (
    "id" TEXT NOT NULL,
    "tourInfoId" TEXT NOT NULL,
    "day" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "tour_itinerary_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tour_price_tiers" (
    "id" TEXT NOT NULL,
    "tourInfoId" TEXT NOT NULL,
    "pax" INTEGER NOT NULL,
    "pricePerPaxUsd" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "tour_price_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tour_itinerary_stops_tourInfoId_day_sortOrder_idx" ON "tour_itinerary_stops"("tourInfoId", "day", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "tour_price_tiers_tourInfoId_pax_key" ON "tour_price_tiers"("tourInfoId", "pax");

-- AddForeignKey
ALTER TABLE "tour_package_infos" ADD CONSTRAINT "tour_package_infos_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tour_itinerary_stops" ADD CONSTRAINT "tour_itinerary_stops_tourInfoId_fkey" FOREIGN KEY ("tourInfoId") REFERENCES "tour_package_infos"("productId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tour_price_tiers" ADD CONSTRAINT "tour_price_tiers_tourInfoId_fkey" FOREIGN KEY ("tourInfoId") REFERENCES "tour_package_infos"("productId") ON DELETE CASCADE ON UPDATE CASCADE;
