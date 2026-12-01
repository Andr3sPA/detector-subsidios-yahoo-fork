CREATE TABLE "program_round_coverage_versions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "program_round_coverage_versions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"program_id" integer NOT NULL,
	"edition" text NOT NULL,
	"source_id" integer NOT NULL,
	"verified_at" timestamp with time zone,
	"coverage" jsonb NOT NULL,
	CONSTRAINT "program_round_coverage_versions_array" CHECK (jsonb_typeof("program_round_coverage_versions"."coverage") = 'array' and jsonb_array_length("program_round_coverage_versions"."coverage") > 0)
);
--> statement-breakpoint
ALTER TABLE "program_round_coverage_versions" ADD CONSTRAINT "program_round_coverage_versions_source_id_data_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_round_coverage_versions" ADD CONSTRAINT "program_round_coverage_versions_round_fk" FOREIGN KEY ("program_id","edition") REFERENCES "public"."program_rounds"("program_id","edition") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "program_round_coverage_versions_round_idx" ON "program_round_coverage_versions" USING btree ("program_id","edition","id");
--> statement-breakpoint
INSERT INTO "program_round_coverage_versions" ("program_id", "edition", "source_id", "verified_at", "coverage")
SELECT programs.id, initial.edition, rounds.source_id, NULL, initial.coverage::jsonb
FROM (VALUES
	('mi-casa-segura-meta', '2026-2', '["villavicencio"]'),
	('talento-capital-formacion', '10.1', '["bogota"]'),
	('fondo-emprender-sena', '168 · Volver a Crecer', '["caldas","choco","quindio","risaralda","tolima","valle-del-cauca"]'),
	('fondo-emprender-sena', '329 · San Agustín, Huila', '["san-agustin"]'),
	('fondo-emprender-sena', '162 · Indígenas', '["nacional"]'),
	('fondos-sapiencia-pregrados', '2027-1', '["medellin"]'),
	('fondos-sapiencia-pregrados', '2026-1', '["medellin"]'),
	('fondo-emprender-sena', '309 · El Peñol, Antioquia', '["el-penol"]')
) AS initial(program_slug, edition, coverage)
INNER JOIN programs ON programs.slug = initial.program_slug
INNER JOIN program_rounds rounds ON rounds.program_id = programs.id AND rounds.edition = initial.edition
ORDER BY programs.id, initial.edition;