import {
  upsertMinviviendaHousingAssignments,
  type MinviviendaHousingAssignment,
} from "../repositories/minvivienda-assignments";
import { createSourceSyncStore, runSourceSyncPage } from "./source-sync-runner";
import { fetchMinviviendaHousingAssignments } from "./sources/minvivienda";

type SqlExecutor = Parameters<typeof createSourceSyncStore>[0];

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
    {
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
    },
  );
}
