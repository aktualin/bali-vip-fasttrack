-- tondest.com-style 4-step checkout:
-- Additional Service -> Booking Form -> Payment -> Result
--
-- 1) passengers: single fullName ("Name as per ID") replaces firstName/lastName/passportNumber
ALTER TABLE "passengers" ADD COLUMN "fullName" TEXT;

UPDATE "passengers"
SET "fullName" = btrim("firstName" || ' ' || coalesce("lastName", ''));

ALTER TABLE "passengers" ALTER COLUMN "fullName" SET NOT NULL;
ALTER TABLE "passengers" DROP COLUMN "firstName";
ALTER TABLE "passengers" DROP COLUMN "lastName";
ALTER TABLE "passengers" DROP COLUMN "passportNumber";

-- 2) bookings: contact split into first/last, plus new tondest form fields
ALTER TABLE "bookings" ADD COLUMN "contactFirstName" TEXT;
ALTER TABLE "bookings" ADD COLUMN "contactLastName" TEXT;
ALTER TABLE "bookings" ADD COLUMN "locationAddress" TEXT;
ALTER TABLE "bookings" ADD COLUMN "phoneCountryCode" TEXT NOT NULL DEFAULT '+62';
ALTER TABLE "bookings" ADD COLUMN "bookingForSelf" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "bookings" ADD COLUMN "addonsCompletedAt" TIMESTAMP(3);

UPDATE "bookings"
SET "contactFirstName" = split_part("contactName", ' ', 1),
    "contactLastName"  = CASE
      WHEN position(' ' in "contactName") > 0
      THEN nullif(btrim(substring("contactName" from position(' ' in "contactName") + 1)), '')
      ELSE NULL
    END
WHERE "contactName" IS NOT NULL;

ALTER TABLE "bookings" DROP COLUMN "contactName";

-- Bookings that already completed details (or moved past PENDING) under the
-- old 3-step flow skip the new "Additional Service" step.
UPDATE "bookings"
SET "addonsCompletedAt" = coalesce("detailsCompletedAt", "createdAt")
WHERE "detailsCompletedAt" IS NOT NULL OR "status" <> 'PENDING';

-- 3) service_addons: collapsible group + Qty upper bound for the checkout step
ALTER TABLE "service_addons" ADD COLUMN "groupName" TEXT;
ALTER TABLE "service_addons" ADD COLUMN "maxQuantity" INTEGER NOT NULL DEFAULT 10;
