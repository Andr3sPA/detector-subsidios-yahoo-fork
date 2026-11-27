CREATE TYPE "public"."program_benefit_type" AS ENUM('forgivable_credit');--> statement-breakpoint
ALTER TABLE "program_rounds" ADD COLUMN "benefit_type" "program_benefit_type";