-- AlterTable: add isActive column to users, default TRUE, backfill existing rows
ALTER TABLE "users" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
