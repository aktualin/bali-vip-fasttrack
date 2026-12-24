-- Money in the database is USD-only (house rule). IDR is derived at charge
-- time by lib/fx.ts for gateways that cannot charge USD (Xendit) and never
-- stored; PayPal charges the USD amount natively.

-- AlterTable
ALTER TABLE "payments" DROP COLUMN "amountIdr";
