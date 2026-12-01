import {
  beginSourceSync,
  commitSourceSyncPage,
  failSourceSync,
  getSourceSyncResumeOffset,
} from "../repositories/source-sync";

type SqlExecutor = Parameters<typeof beginSourceSync>[0];

export type SourceSyncPage<T> = {
  records: T[];
  nextOffset: number | null;
};

export type SourceSyncStore = {
  begin: (sourceId: number, startedAt: Date) => Promise<string>;
  getResumeOffset: (sourceId: number) => Promise<number>;
  commitPage: (input: {
    jobId: string;
    sourceId: number;
    pageOffset: number;
    nextOffset: number | null;
    verifiedAt: Date;
  }) => Promise<"committed" | "duplicate">;
  fail: (input: {
    jobId: string;
    sourceId: number;
    failedAt: Date;
    errorCode: string;
  }) => Promise<void>;
};

export type SourceSyncRunnerDependencies<T> = {
  store: SourceSyncStore;
  fetchPage: (input: {
    sourceId: number;
    offset: number;
    limit: number;
  }) => Promise<SourceSyncPage<T>>;
  persistPage: (input: {
    sourceId: number;
    offset: number;
    records: T[];
  }) => Promise<void>;
  now?: () => Date;
};

export function createSourceSyncStore(db: SqlExecutor): SourceSyncStore {
  return {
    begin: (sourceId, startedAt) => beginSourceSync(db, sourceId, startedAt),
    getResumeOffset: (sourceId) => getSourceSyncResumeOffset(db, sourceId),
    commitPage: (input) => commitSourceSyncPage(db, input),
    fail: (input) => failSourceSync(db, input),
  };
}

function assertPageSize(limit: number) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1_000) {
    throw new Error("El tamaño de página debe ser un entero entre 1 y 1000.");
  }
}

function assertValidPage<T>(
  page: SourceSyncPage<T>,
  offset: number,
): asserts page is SourceSyncPage<T> {
  if (!page || !Array.isArray(page.records)) {
    throw new Error("La fuente devolvió una página inválida.");
  }
  if (page.nextOffset !== null
    && (!Number.isSafeInteger(page.nextOffset) || page.nextOffset <= offset)) {
    throw new Error("La fuente devolvió un siguiente offset inválido.");
  }
}

export async function runSourceSyncPage<T>(
  input: { sourceId: number; pageSize: number },
  dependencies: SourceSyncRunnerDependencies<T>,
) {
  assertPageSize(input.pageSize);
  const now = dependencies.now ?? (() => new Date());
  const startedAt = now();
  const jobId = await dependencies.store.begin(input.sourceId, startedAt);
  let errorCode = "CHECKPOINT_READ_FAILED";

  try {
    const offset = await dependencies.store.getResumeOffset(input.sourceId);
    errorCode = "PAGE_FETCH_FAILED";
    const page = await dependencies.fetchPage({
      sourceId: input.sourceId,
      offset,
      limit: input.pageSize,
    });
    errorCode = "PAGE_INVALID";
    assertValidPage(page, offset);
    errorCode = "PAGE_PERSIST_FAILED";
    await dependencies.persistPage({
      sourceId: input.sourceId,
      offset,
      records: page.records,
    });
    errorCode = "CHECKPOINT_WRITE_FAILED";
    const verifiedAt = now();
    const checkpoint = await dependencies.store.commitPage({
      jobId,
      sourceId: input.sourceId,
      pageOffset: offset,
      nextOffset: page.nextOffset,
      verifiedAt,
    });

    return {
      jobId,
      pageOffset: offset,
      recordCount: page.records.length,
      nextOffset: page.nextOffset,
      checkpoint,
    } as const;
  } catch (error) {
    try {
      await dependencies.store.fail({
        jobId,
        sourceId: input.sourceId,
        failedAt: now(),
        errorCode,
      });
    } catch (failureError) {
      throw new AggregateError(
        [error, failureError],
        "La sincronización falló y no pudo marcarse como fallida.",
      );
    }
    throw error;
  }
}
