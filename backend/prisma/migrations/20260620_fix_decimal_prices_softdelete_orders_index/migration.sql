-- Migration: soft delete index + orders listing indexes
-- Compatible with PostgreSQL 12+
-- NOTE: price columns kept as DOUBLE PRECISION (Float in Prisma schema).
-- Rounding to 2 decimal places is enforced at the application layer.

-- Partial index: active products only (deletedAt IS NULL)
DROP INDEX IF EXISTS "products_deletedAt_null_idx";
CREATE INDEX "products_deletedAt_null_idx"
  ON "products" ("id")
  WHERE "deletedAt" IS NULL;

-- Index for orders listing filtered by operator
DROP INDEX IF EXISTS "orders_operator_status_created_idx";
CREATE INDEX "orders_operator_status_created_idx"
  ON "orders" ("operatorId", "status", "createdAt");

-- Index for admin listing filtered by status only
DROP INDEX IF EXISTS "orders_status_created_idx";
CREATE INDEX "orders_status_created_idx"
  ON "orders" ("status", "createdAt");
