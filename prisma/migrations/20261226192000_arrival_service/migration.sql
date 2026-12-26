BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE "bookings"
  ADD COLUMN "signboardName" TEXT,
  ADD COLUMN "specialRequests" TEXT,
  ADD COLUMN "arrivalSnapshot" JSONB;

ALTER TABLE "addon_masters" ADD COLUMN "vehicleCapacity" INTEGER
  CHECK ("vehicleCapacity" > 0);

UPDATE "addon_masters" SET "vehicleCapacity" = 3
WHERE "groupName" = 'Airport Transfer' AND name LIKE 'Zone % : Car Capacity (1 - 3 pax)'
  AND pricing = 'PER_BOOKING'
  AND EXISTS (
    SELECT 1 FROM product_addons pa
    JOIN products p ON p.id = pa."productId"
    WHERE pa."masterId" = addon_masters.id
      AND p.slug IN ('fast-track-arrival-dps', 'meet-greet-arrival-dps')
  );

COMMIT;
