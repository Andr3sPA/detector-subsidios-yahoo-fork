ALTER TYPE "public"."program_benefit_type" ADD VALUE 'financing';--> statement-breakpoint
ALTER TABLE "program_rounds" ALTER COLUMN "closes_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "program_rounds" ADD COLUMN "closes_on" date;--> statement-breakpoint
ALTER TABLE "program_rounds" ADD CONSTRAINT "program_rounds_close_precision" CHECK (("program_rounds"."closes_at" is null) <> ("program_rounds"."closes_on" is null));