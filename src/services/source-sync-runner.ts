import {
  beginOrResumeSourceSync,
  commitSourceSyncPage,
  failSourceSync,
  getSourceSyncResumeOffset,
} from "../repositories/source-sync";

type SqlExecutor = Parameters<typeof beginOrResumeSourceSync>[0];

export const MAX_SOURCE_SYNC_PAGES_PER_RUN = 3;

export type SourceSyncPage<T> = {
  records: T[];
  nextOffset: number | null;
  rejectedCount?: number;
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
    verifiedAt: Date;
  }) => Promise<void>;
  now?: () => Date;
};

export function createSourceSyncStore(db: SqlExecutor): SourceSyncStore {
  return {
    begin: (sourceId, startedAt) => beginOrResumeSourceSync(db, sourceId, startedAt),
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

function assertPageCount(maxPages: number) {
  if (!Number.isSafeInteger(maxPages)
    || maxPages < 1
    || maxPages > MAX_SOURCE_SYNC_PAGES_PER_RUN) {
    throw new Error(
      `El máximo de páginas por ejecución debe estar entre 1 y ${MAX_SOURCE_SYNC_PAGES_PER_RUN}.`,
    );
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
  if (page.rejectedCount !== undefined
    && (!Number.isSafeInteger(page.rejectedCount) || page.rejectedCount < 0)) {
    throw new Error("La fuente devolvió un conteo inválido de registros rechazados.");
  }
  if (page.rejectedCount) {
    throw new Error(`La fuente devolvió ${page.rejectedCount} registros inválidos.`);
  }
}

export async function runSourceSyncPages<T>(
  input: { sourceId: number; pageSize: number; maxPages?: number },
  dependencies: SourceSyncRunnerDependencies<T>,
) {
  assertPageSize(input.pageSize);
  const maxPages = input.maxPages ?? MAX_SOURCE_SYNC_PAGES_PER_RUN;
  assertPageCount(maxPages);
  const now = dependencies.now ?? (() => new Date());
  const startedAt = now();
  const jobId = await dependencies.store.begin(input.sourceId, startedAt);
  let errorCode = "CHECKPOINT_READ_FAILED";

  try {
    let offset = await dependencies.store.getResumeOffset(input.sourceId);
    const pages: {
      pageOffset: number;
      recordCount: number;
      nextOffset: number | null;
      checkpoint: "committed" | "duplicate";
    }[] = [];
    for (let pageNumber = 0; pageNumber < maxPages; pageNumber += 1) {
      errorCode = "PAGE_FETCH_FAILED";
      const page = await dependencies.fetchPage({
        sourceId: input.sourceId,
        offset,
        limit: input.pageSize,
      });
      errorCode = "PAGE_INVALID";
      assertValidPage(page, offset);
      const verifiedAt = now();
      errorCode = "PAGE_PERSIST_FAILED";
      await dependencies.persistPage({
        sourceId: input.sourceId,
        offset,
        records: page.records,
        verifiedAt,
      });
      errorCode = "CHECKPOINT_WRITE_FAILED";
      const checkpoint = await dependencies.store.commitPage({
        jobId,
        sourceId: input.sourceId,
        pageOffset: offset,
        nextOffset: page.nextOffset,
        verifiedAt,
      });
      pages.push({
        pageOffset: offset,
        recordCount: page.records.length,
        nextOffset: page.nextOffset,
        checkpoint,
      });
      if (page.nextOffset === null) break;
      offset = page.nextOffset;
    }

    const lastPage = pages[pages.length - 1];
    return {
      jobId,
      pages,
      pageCount: pages.length,
      recordCount: pages.reduce((total, page) => total + page.recordCount, 0),
      completed: lastPage.nextOffset === null,
      nextOffset: lastPage.nextOffset,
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

export async function runSourceSyncPage<T>(
  input: { sourceId: number; pageSize: number },
  dependencies: SourceSyncRunnerDependencies<T>,
) {
  const result = await runSourceSyncPages({ ...input, maxPages: 1 }, dependencies);
  const [page] = result.pages;
  return { jobId: result.jobId, ...page };
}
