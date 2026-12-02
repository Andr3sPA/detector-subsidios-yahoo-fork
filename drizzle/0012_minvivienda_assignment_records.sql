CREATE TABLE "minvivienda_assignment_records" (
	"source_id" integer NOT NULL,
	"external_id" text NOT NULL,
	"municipality" text NOT NULL,
	"municipality_code" text NOT NULL,
	"department" text NOT NULL,
	"department_code" text NOT NULL,
	"assigned_year" integer NOT NULL,
	"provider_status" text NOT NULL,
	"program" text NOT NULL,
	"households" bigint NOT NULL,
	"assigned_value" bigint NOT NULL,
	"verified_at" timestamp with time zone NOT NULL,
	CONSTRAINT "minvivienda_assignment_records_pk" PRIMARY KEY("source_id","external_id"),
	CONSTRAINT "minvivienda_assignment_records_year" CHECK ("assigned_year" between 2003 and 2100),
	CONSTRAINT "minvivienda_assignment_records_counts" CHECK ("households" >= 0 and "assigned_value" >= 0)
);
--> statement-breakpoint
ALTER TABLE "minvivienda_assignment_records" ADD CONSTRAINT "minvivienda_assignment_records_source_id_data_sources_id_fk"
	FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;
