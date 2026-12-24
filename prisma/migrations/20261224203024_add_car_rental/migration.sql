-- CreateEnum
CREATE TYPE "Transmission" AS ENUM ('AUTOMATIC', 'MANUAL');

-- CreateEnum
CREATE TYPE "RentalDriverOption" AS ENUM ('WITH_DRIVER', 'SELF_DRIVE');

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "rentalDays" INTEGER,
ADD COLUMN     "rentalDriverOption" "RentalDriverOption",
ADD COLUMN     "rentalEnd" TIMESTAMP(3),
ADD COLUMN     "rentalExtraHourUsd" DECIMAL(10,2),
ADD COLUMN     "rentalHoursPerDay" INTEGER,
ADD COLUMN     "rentalPackageName" TEXT,
ADD COLUMN     "rentalPerDayUsd" DECIMAL(10,2),
ADD COLUMN     "rentalStart" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "car_profiles" (
    "productId" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "vehicleClass" TEXT NOT NULL,
    "seats" INTEGER NOT NULL,
    "luggage" INTEGER NOT NULL,
    "transmission" "Transmission" NOT NULL,
    "fuel" TEXT,
    "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "selfDriveAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "car_profiles_pkey" PRIMARY KEY ("productId")
);

-- CreateTable
CREATE TABLE "car_packages" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "driverOption" "RentalDriverOption" NOT NULL,
    "hoursPerDay" INTEGER NOT NULL,
    "perDayUsd" DECIMAL(10,2) NOT NULL,
    "extraHourUsd" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "car_packages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "car_packages_productId_isActive_idx" ON "car_packages"("productId", "isActive");

-- AddForeignKey
ALTER TABLE "car_profiles" ADD CONSTRAINT "car_profiles_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "car_packages" ADD CONSTRAINT "car_packages_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
