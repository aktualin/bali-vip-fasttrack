-- Add-on quantities are now unlimited: the picker is a −/+ stepper instead of a
-- select bounded by per-addon min/max columns. Zero still means "not selected".
BEGIN;
ALTER TABLE "service_addons" DROP CONSTRAINT IF EXISTS "service_addons_quantity_check";
ALTER TABLE "service_addons"
  DROP COLUMN IF EXISTS "minQuantity",
  DROP COLUMN IF EXISTS "maxQuantity";
COMMIT;
