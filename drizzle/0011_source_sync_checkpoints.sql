CREATE TYPE "sync_job_status" AS ENUM ('running', 'completed', 'failed');
--> statement-breakpoint
CREATE TABLE "sync_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"source_id" integer NOT NULL,
	"status" "sync_job_status" DEFAULT 'running' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"error_code" text,
	CONSTRAINT "sync_jobs_terminal_state" CHECK (
		("status" = 'running' and "completed_at" is null and "error_code" is null)
		or ("status" = 'completed' and "completed_at" is not null and "error_code" is null)
		or ("status" = 'failed' and "completed_at" is not null and "error_code" is not null)
	),
	CONSTRAINT "sync_jobs_error_code" CHECK ("error_code" is null or "error_code" ~ '^[A-Z][A-Z0-9_]{0,39}$')
);
--> statement-breakpoint
ALTER TABLE "sync_jobs" ADD CONSTRAINT "sync_jobs_source_id_data_sources_id_fk"
	FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "sync_jobs_source_started_idx" ON "sync_jobs" USING btree ("source_id", "started_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "sync_jobs_one_running_per_source_idx" ON "sync_jobs" USING btree ("source_id")
	WHERE "status" = 'running';
--> statement-breakpoint
CREATE TABLE "sync_checkpoints" (
	"source_id" integer PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"last_page_offset" integer NOT NULL,
	"next_offset" integer,
	"is_complete" boolean NOT NULL,
	"verified_at" timestamp with time zone NOT NULL,
	CONSTRAINT "sync_checkpoints_offsets" CHECK (
		"last_page_offset" >= 0 and ("next_offset" is null or "next_offset" >= 0)
	),
	CONSTRAINT "sync_checkpoints_completion" CHECK ("is_complete" = ("next_offset" is null))
);
--> statement-breakpoint
ALTER TABLE "sync_checkpoints" ADD CONSTRAINT "sync_checkpoints_source_id_data_sources_id_fk"
	FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sync_checkpoints" ADD CONSTRAINT "sync_checkpoints_job_id_sync_jobs_id_fk"
	FOREIGN KEY ("job_id") REFERENCES "public"."sync_jobs"("id") ON DELETE no action ON UPDATE no action;
