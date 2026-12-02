import {
  upsertInderOfferRecords,
  type InderOffer,
} from "../repositories/inder-offers";
import { createSourceSyncStore, runSourceSyncPage } from "./source-sync-runner";
import { fetchInderOffers } from "./sources/inder";

type SqlExecutor = Parameters<typeof createSourceSyncStore>[0];

export async function runInderOfferSyncPage(
  db: SqlExecutor,
  input: {
    sourceId: number;
    pageSize?: number;
    request?: typeof fetch;
    now?: () => Date;
  },
) {
  return runSourceSyncPage<InderOffer>(
    { sourceId: input.sourceId, pageSize: input.pageSize ?? 100 },
    {
      store: createSourceSyncStore(db),
      fetchPage: async ({ offset, limit }) => {
        const page = await fetchInderOffers(
          { offset, limit },
          input.request ?? fetch,
        );
        return {
          records: page.offers,
          nextOffset: page.nextOffset,
          rejectedCount: page.rejectedCount,
        };
      },
      persistPage: async ({ sourceId, records, verifiedAt }) => {
        await upsertInderOfferRecords(db, {
          sourceId,
          offers: records,
          verifiedAt,
        });
      },
      now: input.now,
    },
  );
}
