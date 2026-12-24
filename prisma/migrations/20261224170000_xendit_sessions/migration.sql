ALTER TYPE "PaymentProvider" ADD VALUE 'XENDIT';
ALTER TABLE "payments" ADD COLUMN "sessionId" TEXT;
CREATE UNIQUE INDEX "payments_sessionId_key" ON "payments"("sessionId");
