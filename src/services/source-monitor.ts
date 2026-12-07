import { createHash } from "node:crypto";
import { z } from "zod";

export const sourceMonitorTargets = [
  {
    sourceKey: "48fq-mxnm",
    name: "SUIT · detalle de trámites",
    datasetUrl: "https://www.datos.gov.co/d/48fq-mxnm",
    canonicalUrl: "https://www.datos.gov.co/api/views/48fq-mxnm.json",
    expectedLicenseId: "CC_40_BY_SA",
  },
  {
    sourceKey: "h2yr-zfb2",
    name: "MinVivienda · subsidios asignados",
    datasetUrl: "https://www.datos.gov.co/d/h2yr-zfb2",
    canonicalUrl: "https://www.datos.gov.co/api/views/h2yr-zfb2.json",
    expectedLicenseId: "CC_40_BY_SA",
  },
  {
    sourceKey: "kvs2-zsr7",
    name: "INDER · oferta institucional",
    datasetUrl: "https://www.datos.gov.co/d/kvs2-zsr7",
    canonicalUrl: "https://www.datos.gov.co/api/views/kvs2-zsr7.json",
    expectedLicenseId: "CC_40_BY_SA",
  },
] as const;

export const SOURCE_MONITOR_MIN_DELAY_MS = 1_000;
const MAX_METADATA_BYTES = 1_000_000;
const MAX_VALIDATOR_LENGTH = 512;

const metadataSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{4}-[a-z0-9]{4}$/),
  licenseId: z.string().min(1),
  viewLastModified: z.number().int().nonnegative().nullable().optional(),
  rowsUpdatedAt: z.number().int().nonnegative().nullable().optional(),
  columns: z.array(z.object({
    fieldName: z.string().min(1),
    dataTypeName: z.string().min(1),
  })).min(1),
});

export type SourceMonitorState = {
  sourceKey: string;
  canonicalUrl: string;
  httpStatus: number | null;
  observedAt: Date;
  etag: string | null;
  lastModified: string | null;
  contentHash: string | null;
  needsReview: boolean;
  lastChangeAt: Date | null;
};

export type SourceMonitorResult = {
  sourceKey: string;
  canonicalUrl: string;
  httpStatus: number | null;
  observedAt: string;
  signal: "baseline" | "unchanged" | "needs_review" | "error";
  errorCode: string | null;
};

export type SourceMonitorStore = {
  read: (sourceKey: string) => Promise<SourceMonitorState | null>;
  write: (state: SourceMonitorState) => Promise<void>;
};

type MonitorTarget = (typeof sourceMonitorTargets)[number];

export function sourceMonitorHasOperationalError(results: readonly SourceMonitorResult[]) {
  return results.some(({ errorCode }) =>
    errorCode === "NETWORK_ERROR"
    || errorCode === "BODY_READ_FAILED"
    || errorCode === "HTTP_408"
    || errorCode === "HTTP_429"
    || /^HTTP_5\d{2}$/.test(errorCode ?? ""));
}

function validator(response: Response, name: string) {
  const value = response.headers.get(name)?.trim();
  if (!value || value.length > MAX_VALIDATOR_LENGTH || /[\r\n]/.test(value)) return null;
  return value;
}

function timestampOrNull(value: number | null | undefined) {
  return value ?? null;
}

function metadataFingerprint(metadata: z.infer<typeof metadataSchema>) {
  const technicalFields = {
    id: metadata.id,
    licenseId: metadata.licenseId,
    viewLastModified: timestampOrNull(metadata.viewLastModified),
    rowsUpdatedAt: timestampOrNull(metadata.rowsUpdatedAt),
    columns: metadata.columns.map(({ fieldName, dataTypeName }) => [fieldName, dataTypeName]),
  };
  return createHash("sha256").update(JSON.stringify(technicalFields)).digest("hex");
}

function initialState(target: MonitorTarget, observedAt: Date): SourceMonitorState {
  return {
    sourceKey: target.sourceKey,
    canonicalUrl: target.canonicalUrl,
    httpStatus: null,
    observedAt,
    etag: null,
    lastModified: null,
    contentHash: null,
    needsReview: false,
    lastChangeAt: null,
  };
}

function changedState(
  target: MonitorTarget,
  previous: SourceMonitorState | null,
  observedAt: Date,
  httpStatus: number | null,
  needsReview: boolean,
  response?: Response,
): SourceMonitorState {
  const baseline = previous ?? initialState(target, observedAt);
  return {
    ...baseline,
    sourceKey: target.sourceKey,
    canonicalUrl: target.canonicalUrl,
    httpStatus,
    observedAt,
    etag: response ? validator(response, "etag") ?? baseline.etag : baseline.etag,
    lastModified: response
      ? validator(response, "last-modified") ?? baseline.lastModified
      : baseline.lastModified,
    needsReview: baseline.needsReview || needsReview,
    lastChangeAt: baseline.needsReview
      ? baseline.lastChangeAt
      : needsReview
        ? observedAt
        : baseline.lastChangeAt,
    contentHash: baseline.contentHash,
  };
}

async function observeTarget(
  target: MonitorTarget,
  previous: SourceMonitorState | null,
  observedAt: Date,
  request: typeof fetch,
): Promise<{ state: SourceMonitorState; errorCode: string | null }> {
  const headers = new Headers({ Accept: "application/json" });
  if (previous?.etag) headers.set("If-None-Match", previous.etag);
  if (previous?.lastModified) headers.set("If-Modified-Since", previous.lastModified);

  let response: Response;
  try {
    response = await request(target.canonicalUrl, {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return {
      state: changedState(target, previous, observedAt, null, false),
      errorCode: "NETWORK_ERROR",
    };
  }

  if (response.status === 304) {
    if (!previous?.contentHash) {
      return {
        state: changedState(target, previous, observedAt, 304, true, response),
        errorCode: "HTTP_304_NO_BASELINE",
      };
    }
    return {
      state: {
        ...previous,
        httpStatus: 304,
        observedAt,
        etag: validator(response, "etag") ?? previous.etag,
        lastModified: validator(response, "last-modified") ?? previous.lastModified,
      },
      errorCode: null,
    };
  }

  if (response.status !== 200) {
    const transient = response.status === 408 || response.status === 429 || response.status >= 500;
    const redirect = response.status >= 300 && response.status < 400;
    const needsReview = redirect || (!transient && response.status >= 400 && response.status < 500);
    const errorCode = redirect ? "HTTP_REDIRECT" : `HTTP_${response.status}`;
    return {
      state: changedState(target, previous, observedAt, response.status, needsReview, response),
      errorCode,
    };
  }

  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_METADATA_BYTES) {
    return {
      state: changedState(target, previous, observedAt, 200, true, response),
      errorCode: "METADATA_TOO_LARGE",
    };
  }

  let body: string;
  try {
    body = await response.text();
  } catch {
    return {
      state: changedState(target, previous, observedAt, 200, false, response),
      errorCode: "BODY_READ_FAILED",
    };
  }
  if (Buffer.byteLength(body, "utf8") > MAX_METADATA_BYTES) {
    return {
      state: changedState(target, previous, observedAt, 200, true, response),
      errorCode: "METADATA_TOO_LARGE",
    };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return {
      state: changedState(target, previous, observedAt, 200, true, response),
      errorCode: "INVALID_METADATA_JSON",
    };
  }
  const parsed = metadataSchema.safeParse(payload);
  if (!parsed.success || parsed.data.id !== target.sourceKey) {
    return {
      state: changedState(target, previous, observedAt, 200, true, response),
      errorCode: "INVALID_METADATA_SCHEMA",
    };
  }

  const contentHash = metadataFingerprint(parsed.data);
  const changed = previous?.contentHash !== null
    && previous?.contentHash !== undefined
    && previous.contentHash !== contentHash;
  const licenseMismatch = parsed.data.licenseId !== target.expectedLicenseId;
  const needsReview = Boolean(previous?.needsReview || changed || licenseMismatch);
  const state: SourceMonitorState = {
    sourceKey: target.sourceKey,
    canonicalUrl: target.canonicalUrl,
    httpStatus: 200,
    observedAt,
    etag: validator(response, "etag"),
    lastModified: validator(response, "last-modified"),
    contentHash,
    needsReview,
    lastChangeAt: changed || licenseMismatch
      ? previous?.needsReview ? previous.lastChangeAt : observedAt
      : previous?.lastChangeAt ?? null,
  };
  return { state, errorCode: licenseMismatch ? "LICENSE_CHANGED" : null };
}

export async function runOfficialSourceMonitor(
  store: SourceMonitorStore,
  options: {
    targets?: readonly MonitorTarget[];
    request?: typeof fetch;
    now?: () => Date;
    delay?: (milliseconds: number) => Promise<void>;
  } = {},
) {
  const targets = options.targets ?? sourceMonitorTargets;
  const request = options.request ?? fetch;
  const now = options.now ?? (() => new Date());
  const delay = options.delay ?? ((milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)));
  const results: SourceMonitorResult[] = [];

  for (let index = 0; index < targets.length; index += 1) {
    const target = targets[index];
    const observedAt = now();
    const previous = await store.read(target.sourceKey);
    const { state, errorCode } = await observeTarget(target, previous, observedAt, request);
    await store.write(state);
    results.push({
      sourceKey: target.sourceKey,
      canonicalUrl: target.canonicalUrl,
      httpStatus: state.httpStatus,
      observedAt: observedAt.toISOString(),
      signal: state.needsReview
        ? "needs_review"
        : errorCode
          ? "error"
          : previous?.contentHash
            ? "unchanged"
            : "baseline",
      errorCode,
    });
    if (index < targets.length - 1) await delay(SOURCE_MONITOR_MIN_DELAY_MS);
  }

  return results;
}
