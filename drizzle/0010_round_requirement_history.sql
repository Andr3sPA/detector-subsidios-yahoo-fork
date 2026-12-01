CREATE TABLE "program_round_requirement_versions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "program_round_requirement_versions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"program_id" integer NOT NULL,
	"edition" text NOT NULL,
	"source_id" integer NOT NULL,
	"verified_at" timestamp with time zone,
	"requirements" jsonb NOT NULL,
	CONSTRAINT "program_round_requirement_versions_array" CHECK (jsonb_typeof("requirements") = 'array')
);
--> statement-breakpoint
ALTER TABLE "program_round_requirement_versions" ADD CONSTRAINT "program_round_requirement_versions_source_id_data_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "program_round_requirement_versions" ADD CONSTRAINT "program_round_requirement_versions_round_fk" FOREIGN KEY ("program_id","edition") REFERENCES "public"."program_rounds"("program_id","edition") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "program_round_requirement_versions_round_idx" ON "program_round_requirement_versions" USING btree ("program_id","edition","id");
--> statement-breakpoint
INSERT INTO "program_round_requirement_versions" ("program_id", "edition", "source_id", "verified_at", "requirements")
SELECT programs.id, initial.edition, rounds.source_id, NULL, initial.requirements::jsonb
FROM (VALUES
	('talento-capital-formacion', '10.1', 'https://www.agenciaatenea.gov.co/convocatorias/talento-capital-formacion-101', '[{"id":"residencia-bogota","question":"¿Resides en Bogotá D. C.?","explanation":"El lineamiento limita la convocatoria a aspirantes residentes en Bogotá."},{"id":"bachillerato","question":"¿Tienes título de bachiller o validaste el bachillerato ante el ICFES?","explanation":"La ficha exige acreditar bachillerato o su validación ante el ICFES."},{"id":"edad","question":"¿Tienes 18 años cumplidos al cierre de la convocatoria?","explanation":"La edad mínima se mide a la fecha de cierre publicada."}]'),
	('fondo-emprender-sena', '168 · Volver a Crecer', 'https://www.fondoemprender.com/SitePages/FondoEmprenderConv1682026.aspx', '[{"id":"territorio-negocio","question":"¿Está tu negocio en Caldas, Chocó, Quindío, Risaralda, Tolima o Valle del Cauca?","explanation":"Los términos limitan la convocatoria a estos seis departamentos."},{"id":"formalizacion","question":"¿Está formalmente constituido tu negocio?","explanation":"La convocatoria exige acreditar formalización del negocio."},{"id":"afectacion","question":"¿Puedes acreditar que tu negocio se vio afectado por el terremoto del 10 de agosto de 2026 o por incendios forestales?","explanation":"Debes aportar evidencia verificable de una afectación admitida."}]'),
	('mi-casa-segura-meta', '2026-2', 'https://devx.meta.gov.co/media/centrodocumentacion/2026/09/30/Resoluci%C3%B3n_014_de_2026.pdf', '[{"id":"condiciones-sfv","question":"¿Tu hogar cumple las condiciones del subsidio familiar de vivienda del Meta?","explanation":"La resolución requiere que el hogar sea elegible para el subsidio familiar de vivienda."},{"id":"proyecto-vis","question":"¿Te postularías a una vivienda nueva de interés social en un proyecto habilitado en Villavicencio?","explanation":"La postulación corresponde a una vivienda VIS nueva habilitada en Villavicencio."}]')
) AS initial(program_slug, edition, source_url, requirements)
INNER JOIN programs ON programs.slug = initial.program_slug
INNER JOIN program_rounds rounds ON rounds.program_id = programs.id AND rounds.edition = initial.edition
INNER JOIN data_sources sources ON sources.id = rounds.source_id AND sources.canonical_url = initial.source_url;
