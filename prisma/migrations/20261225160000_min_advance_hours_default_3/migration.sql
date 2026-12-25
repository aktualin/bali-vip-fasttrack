-- The generic advance-booking minimum drops from 36 hours to 3: guests may
-- pick a service time as soon as 3 hours ahead. Only rows still carrying the
-- OLD default (36) are rewritten — deliberate per-product leads (e-VOA 48h,
-- tour packages 48h+, car rental 8h) are untouched.

-- AlterTable
ALTER TABLE "products" ALTER COLUMN "minAdvanceHours" SET DEFAULT 3;

-- Data fix: products seeded with the old 36-hour default become 3.
UPDATE "products" SET "minAdvanceHours" = 3 WHERE "minAdvanceHours" = 36;
