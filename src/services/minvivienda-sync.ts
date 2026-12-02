import {
  upsertMinviviendaHousingAssignments,
  type MinviviendaHousingAssignment,
} from "../repositories/minvivienda-assignments";
import {
  createSourceSyncStore,
  runSourceSyncPage,
  runSourceSyncPages,
  type SourceSyncRunnerDependencies,
} from "./source-sync-runner";
import { fetchMinviviendaHousingAssignments } from "./sources/minvivienda";

type SqlExecutor = Parameters<typeof createSourceSyncStore>[0];

function createMinviviendaSyncDependencies(
  db: SqlExecutor,
  input: { request?: typeof fetch; now?: () => Date },
): SourceSyncRunnerDependencies<MinviviendaHousingAssignment> {
  return {
    store: createSourceSyncStore(db),
    fetchPage: async ({ offset, limit }) => {
      const page = await fetchMinviviendaHousingAssignments(
        { offset, limit },
        input.request ?? fetch,
      );
      return {
        records: page.assignments,
        nextOffset: page.nextOffset,
        rejectedCount: page.rejectedCount,
      };
    },
    persistPage: async ({ sourceId, records, verifiedAt }) => {
      await upsertMinviviendaHousingAssignments(db, {
        sourceId,
        assignments: records,
        verifiedAt,
      });
    },
    now: input.now,
  };
}

export async function runMinviviendaHousingSyncPage(
  db: SqlExecutor,
  input: {
    sourceId: number;
    pageSize?: number;
    request?: typeof fetch;
    now?: () => Date;
  },
) {
  return runSourceSyncPage<MinviviendaHousingAssignment>(
    { sourceId: input.sourceId, pageSize: input.pageSize ?? 100 },
    createMinviviendaSyncDependencies(db, input),
  );
}

export async function runMinviviendaHousingSyncPages(
  db: SqlExecutor,
  input: {
    sourceId: number;
    pageSize?: number;
    maxPages?: number;
    request?: typeof fetch;
    now?: () => Date;
  },
) {
  return runSourceSyncPages<MinviviendaHousingAssignment>(
    {
      sourceId: input.sourceId,
      pageSize: input.pageSize ?? 100,
      maxPages: input.maxPages,
    },
    createMinviviendaSyncDependencies(db, input),
  );
}
