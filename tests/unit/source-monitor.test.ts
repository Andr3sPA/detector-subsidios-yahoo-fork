import { expect, it, vi } from "vitest";
import {
  runOfficialSourceMonitor,
  sourceMonitorTargets,
  SOURCE_MONITOR_MIN_DELAY_MS,
  sourceMonitorHasOperationalError,
  type SourceMonitorState,
} from "../../src/services/source-monitor";

const target = sourceMonitorTargets[0];
const observedAt = new Date("2026-12-07T17:00:00.000Z");

function metadata(
  sourceKey = target.sourceKey,
  rowsUpdatedAt = 1_796_650_000,
) {
  return {
    id: sourceKey,
    licenseId: "CC_40_BY_SA",
    viewLastModified: 1_796_650_000,
    rowsUpdatedAt,
    columns: [
      { fieldName: "row_id", dataTypeName: "text", description: "Never persisted." },
      { fieldName: "updated_at", dataTypeName: "calendar_date", description: "Never persisted." },
    ],
  };
}

function storedState(overrides: Partial<SourceMonitorState> = {}): SourceMonitorState {
  return {
    sourceKey: target.sourceKey,
    canonicalUrl: target.canonicalUrl,
    httpStatus: 200,
    observedAt: new Date("2026-12-01T00:00:00.000Z"),
    etag: '"baseline"',
    lastModified: "Tue, 01 Dec 2026 00:00:00 GMT",
    contentHash: "a".repeat(64),
    needsReview: false,
    lastChangeAt: null,
    ...overrides,
  };
}

function memoryStore(initial: SourceMonitorState | null = null) {
  const states = new Map<string, SourceMonitorState>();
  if (initial) states.set(initial.sourceKey, initial);
  return {
    store: {
      read: vi.fn(async (sourceKey: string) => states.get(sourceKey) ?? null),
      write: vi.fn(async (next: SourceMonitorState) => {
        states.set(next.sourceKey, next);
      }),
    },
    get state() {
      return states.get(target.sourceKey) ?? null;
    },
  };
}

it("stores only a technical fingerprint as the initial baseline", async () => {
  const memory = memoryStore();
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(metadata()));

  const [result] = await runOfficialSourceMonitor(memory.store, {
    targets: [target],
    request,
    now: () => observedAt,
  });

  expect(result).toMatchObject({
    sourceKey: target.sourceKey,
    canonicalUrl: target.canonicalUrl,
    httpStatus: 200,
    observedAt: observedAt.toISOString(),
    signal: "baseline",
    errorCode: null,
  });
  expect(memory.state?.contentHash).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(memory.state)).not.toContain("Never persisted");
  expect(request.mock.calls[0][1]?.headers).toBeInstanceOf(Headers);
  expect(new Headers(request.mock.calls[0][1]?.headers).has("If-None-Match")).toBe(false);
});

it("sends cached validators and preserves the fingerprint on HTTP 304", async () => {
  const previous = storedState();
  const memory = memoryStore(previous);
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, {
    status: 304,
    headers: { etag: '"baseline"' },
  }));

  const [result] = await runOfficialSourceMonitor(memory.store, {
    targets: [target],
    request,
    now: () => observedAt,
  });

  const headers = new Headers(request.mock.calls[0][1]?.headers);
  expect(headers.get("If-None-Match")).toBe('"baseline"');
  expect(headers.get("If-Modified-Since")).toBe("Tue, 01 Dec 2026 00:00:00 GMT");
  expect(result).toMatchObject({ httpStatus: 304, signal: "unchanged" });
  expect(memory.state).toMatchObject({
    contentHash: previous.contentHash,
    needsReview: false,
    observedAt,
  });
});

it("turns a changed metadata fingerprint into needs_review without assigning opportunity status", async () => {
  const previous = storedState();
  const memory = memoryStore(previous);
  const changedMetadata = { ...metadata(target.sourceKey, 1_796_650_001), status: "open" };
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(changedMetadata));

  const [result] = await runOfficialSourceMonitor(memory.store, {
    targets: [target],
    request,
    now: () => observedAt,
  });

  expect(result).toMatchObject({ signal: "needs_review", httpStatus: 200 });
  expect(result).not.toHaveProperty("status");
  expect(memory.state).toMatchObject({
    needsReview: true,
    lastChangeAt: observedAt,
    observedAt,
  });
  expect(memory.state).not.toHaveProperty("status");
  expect(memory.state?.contentHash).not.toBe(previous.contentHash);
});

it("raises needs_review if an approved dataset's declared license changes", async () => {
  const memory = memoryStore(storedState());
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
    ...metadata(),
    licenseId: "OTHER_LICENSE",
  }));

  const [result] = await runOfficialSourceMonitor(memory.store, {
    targets: [target],
    request,
    now: () => observedAt,
  });

  expect(result).toMatchObject({
    signal: "needs_review",
    errorCode: "LICENSE_CHANGED",
  });
  expect(memory.state?.needsReview).toBe(true);
});

it.each([429, 503])("records HTTP %i without retrying or claiming a source change", async (status) => {
  const previous = storedState();
  const memory = memoryStore(previous);
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status }));

  const [result] = await runOfficialSourceMonitor(memory.store, {
    targets: [target],
    request,
    now: () => observedAt,
  });

  expect(request).toHaveBeenCalledTimes(1);
  expect(result).toMatchObject({ httpStatus: status, signal: "error", errorCode: `HTTP_${status}` });
  expect(memory.state).toMatchObject({
    contentHash: previous.contentHash,
    needsReview: false,
    httpStatus: status,
  });
  expect(sourceMonitorHasOperationalError([result])).toBe(true);
});

it("keeps a pending review signal and reports later rate limiting as an operational error", async () => {
  const memory = memoryStore(storedState({ needsReview: true, lastChangeAt: observedAt }));
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 429 }));

  const [result] = await runOfficialSourceMonitor(memory.store, {
    targets: [target],
    request,
    now: () => observedAt,
  });

  expect(result).toMatchObject({
    signal: "needs_review",
    errorCode: "HTTP_429",
    httpStatus: 429,
  });
  expect(sourceMonitorHasOperationalError([result])).toBe(true);
});

it("marks a disappeared source for review and spaces requests by the published crawl delay", async () => {
  const targets = sourceMonitorTargets.slice(0, 2);
  const memory = memoryStore();
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 }));
  const delay = vi.fn(async () => undefined);

  const results = await runOfficialSourceMonitor(memory.store, {
    targets,
    request,
    now: () => observedAt,
    delay,
  });

  expect(results.every(({ signal }) => signal === "needs_review")).toBe(true);
  expect(request).toHaveBeenCalledTimes(2);
  expect(delay).toHaveBeenCalledOnce();
  expect(delay).toHaveBeenCalledWith(SOURCE_MONITOR_MIN_DELAY_MS);
});

it("requires a baseline before accepting HTTP 304", async () => {
  const memory = memoryStore();
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 304 }));

  const [result] = await runOfficialSourceMonitor(memory.store, {
    targets: [target],
    request,
    now: () => observedAt,
  });

  expect(result).toMatchObject({
    httpStatus: 304,
    signal: "needs_review",
    errorCode: "HTTP_304_NO_BASELINE",
  });
  expect(memory.state?.contentHash).toBeNull();
});
