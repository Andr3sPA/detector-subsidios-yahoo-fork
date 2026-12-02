CREATE TABLE "suit_procedure_records" (
	"source_id" integer NOT NULL,
	"procedure_number" text NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"entity" text NOT NULL,
	"source_updated_at" text,
	"verified_at" timestamp with time zone NOT NULL,
	CONSTRAINT "suit_procedure_records_pk" PRIMARY KEY("source_id", "procedure_number"),
	CONSTRAINT "suit_procedure_records_identity" CHECK (
		length(trim("procedure_number")) > 0 and length(trim("external_id")) > 0
	)
);
--> statement-breakpoint
ALTER TABLE "suit_procedure_records" ADD CONSTRAINT "suit_procedure_records_source_id_data_sources_id_fk"
	FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "suit_procedure_records_external_idx"
	ON "suit_procedure_records" USING btree ("source_id", "external_id");
