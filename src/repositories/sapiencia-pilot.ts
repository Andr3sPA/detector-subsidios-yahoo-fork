import { sql } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { programEvidenceSchema } from "../services/sources/program-evidence";

const editions = {
  "2027-1": {
    kind: "registration",
    programId: "fondos-sapiencia-pregrados",
    sourceUrl: "https://sapiencia.gov.co/832-nuevos-cupos-creditos-condonables-para-educacion-superior/",
    publishedOn: "2026-10-29",
    startsOn: "2026-10-29",
    endsOn: "2026-11-19",
  },
  "2026-1": {
    kind: "registration",
    programId: "fondos-sapiencia-pregrados",
    sourceUrl: "https://sapiencia.gov.co/alcaldia-de-medellin-359-cupos-creditos-condonables-educacion-superior/",
    publishedOn: "2025-10-27",
    startsOn: "2025-10-27",
    endsOn: "2025-11-20",
  },
} as const;

export async function saveSapienciaPilot(
  db: Pick<ReturnType<typeof connectDatabase>, "execute">,
  verifiedAt: Date,
  edition: keyof typeof editions = "2027-1",
) {
  const evidence = programEvidenceSchema.parse(editions[edition]);
  const closingTime = `${evidence.endsOn}T12:00:00-05:00`;
  await db.execute(sql`
    with entity as (
      insert into government_entities (slug, name, official_url)
      values ('sapiencia', 'Agencia de Educación Postsecundaria de Medellín', 'https://sapiencia.gov.co/')
      on conflict (slug) do update set name = excluded.name
      returning id
    ), source as (
      insert into data_sources (entity_id, canonical_url, format, last_verified_at)
      select id, ${evidence.sourceUrl}, 'html', ${verifiedAt.toISOString()}::timestamptz from entity
      on conflict (canonical_url) do update
        set last_verified_at = greatest(data_sources.last_verified_at, excluded.last_verified_at)
      returning id
    ), program as (
      insert into programs (entity_id, slug, name)
      select id, ${evidence.programId}, 'Fondos Sapiencia Pregrados' from entity
      on conflict (slug) do update set name = excluded.name
      returning id
    )
    insert into program_rounds (program_id, edition, source_id, opens_on, closes_at, published_on, benefit_type)
    select program.id, ${edition}, source.id, ${evidence.startsOn}::date,
      ${closingTime}::timestamptz, ${evidence.publishedOn}::date, 'forgivable_credit'::program_benefit_type
    from program cross join source
    on conflict (program_id, edition) do update set
      source_id = excluded.source_id,
      opens_on = excluded.opens_on,
      closes_at = excluded.closes_at,
      published_on = excluded.published_on,
      benefit_type = excluded.benefit_type
  `);
}
