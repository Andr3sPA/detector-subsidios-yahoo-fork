CREATE TABLE "program_round_versions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "program_round_versions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"program_id" integer NOT NULL,
	"edition" text NOT NULL,
	"source_id" integer NOT NULL,
	"verified_at" timestamp with time zone,
	"opens_on" date NOT NULL,
	"opens_at" timestamp with time zone,
	"closes_at" timestamp with time zone,
	"closes_on" date,
	"published_on" date NOT NULL,
	"benefit_type" "program_benefit_type",
	CONSTRAINT "program_round_versions_open_day" CHECK ("program_round_versions"."opens_at" is null or ("program_round_versions"."opens_at" at time zone 'America/Bogota')::date = "program_round_versions"."opens_on"),
	CONSTRAINT "program_round_versions_close_precision" CHECK (("program_round_versions"."closes_at" is null) <> ("program_round_versions"."closes_on" is null))
);
--> statement-breakpoint
ALTER TABLE "program_round_versions" ADD CONSTRAINT "program_round_versions_source_id_data_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_round_versions" ADD CONSTRAINT "program_round_versions_round_fk" FOREIGN KEY ("program_id","edition") REFERENCES "public"."program_rounds"("program_id","edition") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "program_round_versions_round_idx" ON "program_round_versions" USING btree ("program_id","edition","id");
--> statement-breakpoint
INSERT INTO "program_round_versions" (
	"program_id", "edition", "source_id", "verified_at", "opens_on", "opens_at",
	"closes_at", "closes_on", "published_on", "benefit_type"
)
SELECT
	"program_id", "edition", "source_id", NULL, "opens_on", "opens_at",
	"closes_at", "closes_on", "published_on", "benefit_type"
FROM "program_rounds"
ORDER BY "program_id", "edition";