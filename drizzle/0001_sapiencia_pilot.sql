CREATE TABLE "program_rounds" (
	"program_id" integer NOT NULL,
	"edition" text NOT NULL,
	"source_id" integer NOT NULL,
	"opens_on" date NOT NULL,
	"closes_at" timestamp with time zone NOT NULL,
	"published_on" date NOT NULL,
	CONSTRAINT "program_rounds_pk" PRIMARY KEY("program_id","edition")
);
--> statement-breakpoint
ALTER TABLE "program_rounds" ADD CONSTRAINT "program_rounds_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_rounds" ADD CONSTRAINT "program_rounds_source_id_data_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "program_rounds_source_idx" ON "program_rounds" USING btree ("source_id");