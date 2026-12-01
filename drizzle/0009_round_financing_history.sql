CREATE TABLE "program_round_financing_versions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "program_round_financing_versions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"program_id" integer NOT NULL,
	"edition" text NOT NULL,
	"source_id" integer NOT NULL,
	"verified_at" timestamp with time zone,
	"financing_text" text NOT NULL,
	CONSTRAINT "program_round_financing_versions_text" CHECK (length(trim("financing_text")) > 0)
);
--> statement-breakpoint
ALTER TABLE "program_round_financing_versions" ADD CONSTRAINT "program_round_financing_versions_source_id_data_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "program_round_financing_versions" ADD CONSTRAINT "program_round_financing_versions_round_fk" FOREIGN KEY ("program_id","edition") REFERENCES "public"."program_rounds"("program_id","edition") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "program_round_financing_versions_round_idx" ON "program_round_financing_versions" USING btree ("program_id","edition","id");
--> statement-breakpoint
INSERT INTO "program_round_financing_versions" ("program_id", "edition", "source_id", "verified_at", "financing_text")
SELECT programs.id, initial.edition, rounds.source_id, NULL, initial.financing_text
FROM (VALUES
	('talento-capital-formacion', '10.1', 'Atenea ofrece 500 cupos sin costo. La certificación de industria es gratuita para quienes cumplan al menos 63 de las 90 horas.'),
	('fondo-emprender-sena', '168 · Volver a Crecer', 'Presupuesto total de $34.140.799.482 COP. Los montos por proyecto y las condiciones de condonación se detallan en los términos oficiales.'),
	('fondo-emprender-sena', '329 · San Agustín, Huila', 'Presupuesto total de $711.750.000 COP. Las bases asignan al menos el 70 % a iniciativas asociativas.'),
	('fondo-emprender-sena', '162 · Indígenas', 'Fondo Emprender publicó un presupuesto total de $8.000.000.000 COP para la convocatoria.'),
	('fondos-sapiencia-pregrados', '2027-1', 'El anuncio informó 832 cupos, con 136 financiados con recursos ordinarios y 696 por Presupuesto Participativo.'),
	('fondos-sapiencia-pregrados', '2026-1', 'Sapiencia anunció 359 cupos para esta edición.'),
	('fondo-emprender-sena', '309 · El Peñol, Antioquia', 'Las bases indican un presupuesto total de $711.750.000 COP para la convocatoria.')
) AS initial(program_slug, edition, financing_text)
INNER JOIN programs ON programs.slug = initial.program_slug
INNER JOIN program_rounds rounds ON rounds.program_id = programs.id AND rounds.edition = initial.edition;
