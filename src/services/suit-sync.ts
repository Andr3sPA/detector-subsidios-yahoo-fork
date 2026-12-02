import {
  upsertSuitProcedureRecords,
  type SuitProcedure,
} from "../repositories/suit-procedures";
import { createSourceSyncStore, runSourceSyncPage } from "./source-sync-runner";
import { fetchSuitProcedures } from "./sources/suit";

type SqlExecutor = Parameters<typeof createSourceSyncStore>[0];

export async function runSuitSyncPage(
  db: SqlExecutor,
  input: {
    sourceId: number;
    pageSize?: number;
    request?: typeof fetch;
    now?: () => Date;
  },
) {
  return runSourceSyncPage<SuitProcedure>(
    { sourceId: input.sourceId, pageSize: input.pageSize ?? 100 },
    {
      store: createSourceSyncStore(db),
      fetchPage: async ({ offset, limit }) => {
        const page = await fetchSuitProcedures(
          { offset, limit },
          input.request ?? fetch,
        );
        return {
          records: page.procedures,
          nextOffset: page.nextOffset,
          rejectedCount: page.rejectedCount,
        };
      },
      persistPage: async ({ sourceId, records, verifiedAt }) => {
        await upsertSuitProcedureRecords(db, {
          sourceId,
          procedures: records,
          verifiedAt,
        });
      },
      now: input.now,
    },
  );
}
