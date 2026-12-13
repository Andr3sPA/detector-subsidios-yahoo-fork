import { sql, type SQL } from "drizzle-orm";
import { officialLink } from "../services/round-display";
import {
  roundFacts,
  type OfficialStatusObservation,
} from "../services/round-facts";

type SqlExecutor = { execute: (query: SQL) => PromiseLike<unknown> };
type QueryRow = Record<string, unknown>;

function resultRows(result: unknown): QueryRow[] {
  if (Array.isArray(result)) return result.filter(isRow);
  if (isRow(result) && Array.isArray(result.rows)) return result.rows.filter(isRow);
  throw new Error("La base devolvió un resultado inesperado al leer observaciones oficiales.");
}

function isRow(value: unknown): value is QueryRow {
  return typeof value === "object" && value !== null;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function readObservation(row: QueryRow): OfficialStatusObservation {
  if (
    typeof row.observedOn !== "string"
    || !validDate(row.observedOn)
    || (row.status !== "open" && row.status !== "closed" && row.status !== "unavailable")
    || typeof row.note !== "string"
    || !row.note.trim()
    || typeof row.sourceUrl !== "string"
    || !officialLink(row.sourceUrl)
  ) {
    throw new Error("La observación oficial persistida no tiene datos válidos.");
  }
  return {
    observedOn: row.observedOn,
    status: row.status,
    note: row.note,
    sourceUrl: row.sourceUrl,
  };
}

function observationJson(observations: ReturnType<typeof observationSeeds>) {
  return JSON.stringify(observations.map((observation) => ({
    program_slug: observation.programSlug,
    edition: observation.edition,
    observed_on: observation.observedOn,
    status: observation.status,
    note: observation.note,
    source_url: observation.sourceUrl,
  })));
}

function observationSeeds() {
  return roundFacts.flatMap(({ programSlug, edition, officialStatusObservations }) =>
    (officialStatusObservations ?? []).map((observation) => ({
      programSlug,
      edition,
      ...observation,
    })),
  );
}

export function programRoundStatusObservationsQuery(programSlug: string, edition: string) {
  return sql`
    select observations.observed_on::text as "observedOn",
      observations.status, observations.note, observations.source_url as "sourceUrl"
    from program_round_status_observations observations
    inner join programs on programs.id = observations.program_id
    where programs.slug = ${programSlug}
      and observations.edition = ${edition}
    order by observations.observed_on desc, observations.id desc
  `;
}

export function parseProgramRoundStatusObservations(result: unknown) {
  return resultRows(result).map(readObservation);
}

export async function listProgramRoundStatusObservations(db: SqlExecutor, programSlug: string, edition: string) {
  return parseProgramRoundStatusObservations(await db.execute(programRoundStatusObservationsQuery(programSlug, edition)));
}

export async function seedOfficialStatusObservations(db: SqlExecutor) {
  const observations = observationSeeds().map((entry) => {
    const sourceUrl = officialLink(entry.sourceUrl);
    const note = entry.note.trim();
    if (!validDate(entry.observedOn) || !sourceUrl || !note) {
      throw new Error(`La observación oficial de ${entry.programSlug} · ${entry.edition} no es válida.`);
    }
    return { ...entry, note, sourceUrl };
  });
  if (observations.length === 0) return 0;
  const serialized = observationJson(observations);

  const missing = resultRows(await db.execute(sql`
    with observations as (
      select * from jsonb_to_recordset(${serialized}::jsonb) as row_data(
        program_slug text, edition text, observed_on date, status text, note text, source_url text
      )
    )
    select observations.program_slug, observations.edition
    from observations
    left join programs on programs.slug = observations.program_slug
    left join program_rounds on program_rounds.program_id = programs.id
      and program_rounds.edition = observations.edition
    where program_rounds.program_id is null
  `));
  if (missing.length > 0) {
    const [row] = missing;
    throw new Error(`No existe la edición ${String(row.program_slug)} · ${String(row.edition)} para guardar su observación oficial.`);
  }

  const inserted = resultRows(await db.execute(sql`
    with observations as (
      select * from jsonb_to_recordset(${serialized}::jsonb) as row_data(
        program_slug text, edition text, observed_on date, status text, note text, source_url text
      )
    )
    insert into program_round_status_observations (
      program_id, edition, observed_on, status, note, source_url
    )
    select programs.id, observations.edition, observations.observed_on, observations.status,
      observations.note, observations.source_url
    from observations
    inner join programs on programs.slug = observations.program_slug
    inner join program_rounds on program_rounds.program_id = programs.id
      and program_rounds.edition = observations.edition
    on conflict (program_id, edition, observed_on, source_url) do nothing
    returning id
  `));
  return inserted.length;
}
