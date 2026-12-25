-- Add-on redesign: per-product ServiceAddon/AddonGroup -> global AddonMaster
-- catalog + ProductAddon paste-links (with thin per-product overrides).
-- Data migration runs BEFORE dropping the legacy tables; rollback = the three
-- CSV backups under /tmp/bvf-*.csv taken before deploy.

-- 1) New tables ------------------------------------------------------------
CREATE TABLE "addon_masters" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priceUsd" DECIMAL(10,2) NOT NULL,
    "pricing" "AddonPricing" NOT NULL DEFAULT 'PER_BOOKING',
    "groupName" TEXT,
    "selectMode" "AddonSelectMode" NOT NULL DEFAULT 'MULTIPLE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "addon_masters_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "product_addons" (
    "productId" TEXT NOT NULL,
    "masterId" TEXT NOT NULL,
    "priceUsd" DECIMAL(10,2),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_addons_pkey" PRIMARY KEY ("productId","masterId")
);

CREATE INDEX "addon_masters_isActive_sortOrder_idx" ON "addon_masters"("isActive", "sortOrder");
CREATE INDEX "product_addons_masterId_idx" ON "product_addons"("masterId");

-- 2) Dedup legacy rows into masters -----------------------------------------
-- Identity: (name, pricing, groupName, description). Default price = mode()
-- (smallest among ties). selectMode: profiled uniformly MULTIPLE. Inactive
-- rows would be treated as detached (profiled: none exist). The old-id ->
-- master-id map lives in a temp table for the following steps.
CREATE TEMP TABLE _addon_map AS
WITH grouped AS (
  SELECT
    s.id,
    s."productId",
    s."priceUsd",
    s."sortOrder",
    s.name,
    s.pricing,
    s."groupName",
    s.description,
    md5(s.name || '|' || s.pricing::text || '|' || coalesce(s."groupName", '') || '|' || coalesce(s.description, '')) AS key
  FROM "service_addons" s
  WHERE s."isActive"
),
idents AS (
  SELECT
    key,
    max(name) AS name,
    max(pricing) AS pricing,
    max("groupName") AS "groupName",
    max(description) AS description,
    mode() WITHIN GROUP (ORDER BY "priceUsd" ASC) AS def_price,
    min("sortOrder") AS grp_sort
  FROM grouped
  GROUP BY key
)
SELECT
  g.id AS old_id,
  'am_' || g.key AS master_id,
  g."productId",
  g."priceUsd" AS row_price,
  i.def_price,
  g."sortOrder",
  i.name, i.pricing, i."groupName", i.description, i.grp_sort
FROM grouped g
JOIN idents i USING (key);

INSERT INTO "addon_masters" ("id","name","description","priceUsd","pricing","groupName","selectMode","isActive","sortOrder","createdAt","updatedAt")
SELECT DISTINCT
  master_id, name, description, def_price, pricing, "groupName", 'MULTIPLE'::"AddonSelectMode", true, grp_sort, now(), now()
FROM _addon_map;

-- 3) Paste links ------------------------------------------------------------
-- One link per (product, master); price override stored only when it differs
-- from the master default; link order = earliest legacy sortOrder on that product.
INSERT INTO "product_addons" ("productId","masterId","priceUsd","sortOrder","createdAt","updatedAt")
SELECT
  m."productId",
  m.master_id,
  CASE WHEN m.row_price IS DISTINCT FROM m.def_price THEN m.row_price ELSE NULL END,
  min(m."sortOrder"),
  now(),
  now()
FROM _addon_map m
GROUP BY m."productId", m.master_id, m.row_price, m.def_price
ON CONFLICT ("productId","masterId") DO NOTHING;

-- 4) Re-point booking snapshots' optional reference --------------------------
-- Legacy FK (addonId -> service_addons) must be gone before values become
-- master ids; the new FK (-> addon_masters) is added in step 5.
ALTER TABLE "booking_addons" DROP CONSTRAINT "booking_addons_addonId_fkey";

UPDATE "booking_addons" ba
SET "addonId" = m.master_id
FROM _addon_map m
WHERE ba."addonId" = m.old_id;

-- Unmapped references (inactive rows, if any existed) become NULL, matching
-- the snapshot-only contract.
UPDATE "booking_addons" SET "addonId" = NULL
WHERE "addonId" IS NOT NULL AND "addonId" NOT IN (SELECT "id" FROM "addon_masters");

-- 5) Swap schema: drop legacy, add FKs ---------------------------------------
ALTER TABLE "addon_groups" DROP CONSTRAINT "addon_groups_productId_fkey";
ALTER TABLE "service_addons" DROP CONSTRAINT "service_addons_productId_fkey";
ALTER TABLE "service_addons" DROP CONSTRAINT "service_addons_productId_groupName_fkey";

DROP TABLE "addon_groups";
DROP TABLE "service_addons";

ALTER TABLE "product_addons" ADD CONSTRAINT "product_addons_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_addons" ADD CONSTRAINT "product_addons_masterId_fkey" FOREIGN KEY ("masterId") REFERENCES "addon_masters"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "booking_addons" ADD CONSTRAINT "booking_addons_addonId_fkey" FOREIGN KEY ("addonId") REFERENCES "addon_masters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
