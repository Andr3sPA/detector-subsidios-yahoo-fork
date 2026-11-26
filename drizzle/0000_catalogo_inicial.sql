CREATE TABLE "data_sources" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "data_sources_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"entity_id" integer NOT NULL,
	"canonical_url" text NOT NULL,
	"format" text NOT NULL,
	"license" text,
	"last_verified_at" timestamp with time zone,
	CONSTRAINT "data_sources_canonical_url_unique" UNIQUE("canonical_url")
);
--> statement-breakpoint
CREATE TABLE "government_entities" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "government_entities_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"official_url" text NOT NULL,
	CONSTRAINT "government_entities_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "program_sources" (
	"program_id" integer NOT NULL,
	"source_id" integer NOT NULL,
	"external_id" text NOT NULL,
	"official_url" text NOT NULL,
	"verified_at" timestamp with time zone NOT NULL,
	CONSTRAINT "program_sources_pk" PRIMARY KEY("source_id","external_id")
);
--> statement-breakpoint
CREATE TABLE "programs" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "programs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"entity_id" integer NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "programs_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "data_sources" ADD CONSTRAINT "data_sources_entity_id_government_entities_id_fk" FOREIGN KEY ("entity_id") REFERENCES "public"."government_entities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_sources" ADD CONSTRAINT "program_sources_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_sources" ADD CONSTRAINT "program_sources_source_id_data_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_entity_id_government_entities_id_fk" FOREIGN KEY ("entity_id") REFERENCES "public"."government_entities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "data_sources_entity_idx" ON "data_sources" USING btree ("entity_id");--> statement-breakpoint
CREATE INDEX "program_sources_program_idx" ON "program_sources" USING btree ("program_id");--> statement-breakpoint
CREATE INDEX "programs_entity_idx" ON "programs" USING btree ("entity_id");