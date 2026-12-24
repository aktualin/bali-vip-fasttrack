BEGIN;
CREATE TYPE "AddonSelectMode" AS ENUM ('MULTIPLE', 'SINGLE');
CREATE TABLE "addon_groups" (
  "productId" TEXT NOT NULL REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "selectMode" "AddonSelectMode" NOT NULL DEFAULT 'MULTIPLE',
  PRIMARY KEY ("productId", "name")
);
INSERT INTO "addon_groups" ("productId", "name")
SELECT DISTINCT "productId", "groupName" FROM "service_addons" WHERE "groupName" IS NOT NULL;

ALTER TABLE "service_addons"
  ADD COLUMN "minQuantity" INTEGER NOT NULL DEFAULT 1,
  ADD CONSTRAINT "service_addons_quantity_check"
    CHECK ("minQuantity" >= 1 AND "minQuantity" <= "maxQuantity" AND "maxQuantity" <= 99),
  ADD CONSTRAINT "service_addons_productId_groupName_fkey"
    FOREIGN KEY ("productId", "groupName") REFERENCES "addon_groups"("productId", "name")
    ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "booking_addons" ADD COLUMN "groupName" TEXT;
COMMIT;
