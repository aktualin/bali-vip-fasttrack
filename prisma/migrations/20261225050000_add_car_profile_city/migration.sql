-- Two-level rental location: city (destination, home "Top destinations"
-- tiles + listing Location) above the existing area (sub-area chips).
-- Backfill keeps existing rows valid: their area was city-level ("Bali").
ALTER TABLE "car_profiles" ADD COLUMN "city" TEXT;
UPDATE "car_profiles" SET "city" = "area" WHERE "city" IS NULL;
ALTER TABLE "car_profiles" ALTER COLUMN "city" SET NOT NULL;
