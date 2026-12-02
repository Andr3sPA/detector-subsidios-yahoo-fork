import { expect, it, vi } from "vitest";
import {
  runSourceSyncPage,
  runSourceSyncPages,
  type SourceSyncStore,
} from "../../src/services/source-sync-runner";

function createStore(initialOffset = 0) {
  let resumeOffset = initialOffset;
  let nextJob = 0;
  let failNextCommit = false;
  const events: string[] = [];
  const failureCodes: string[] = [];
  const offsets: number[] = [];
  const store: SourceSyncStore = {
    begin: async () => `job-${++nextJob}`,
    getResumeOffset: async () => {
      events.push("resume");
      return resumeOffset;
    },
    commitPage: async (input) => {
      events.push("commit");
      offsets.push(input.pageOffset);
      if (failNextCommit) {
        failNextCommit = false;
        throw new Error("checkpoint write failed");
      }
      resumeOffset = input.nextOffset ?? 0;
      return "committed";
    },
    fail: async ({ errorCode }) => {
      events.push("fail");
      failureCodes.push(errorCode);
    },
  };
  return {
    store,
    events,
    failureCodes,
    offsets,
    get resumeOffset() {
      return resumeOffset;
    },
    failNextCommit() {
      failNextCommit = true;
    },
  };
}

const now = () => new Date("2026-12-01T22:00:00.000Z");

it("persists one page before confirming its checkpoint", async () => {
  const state = createStore();
  const result = await runSourceSyncPage(
    { sourceId: 7, pageSize: 25 },
    {
      store: state.store,
      fetchPage: async ({ offset, limit }) => {
        state.events.push("fetch");
        expect(offset).toBe(0);
        expect(limit).toBe(25);
        return { records: [{ id: "row-1" }], nextOffset: 25 };
      },
      persistPage: async () => {
        state.events.push("persist");
      },
      now,
    },
  );

  expect(result).toMatchObject({
    pageOffset: 0,
    recordCount: 1,
    nextOffset: 25,
    checkpoint: "committed",
  });
  expect(state.events.indexOf("persist")).toBeLessThan(state.events.indexOf("commit"));
  expect(state.resumeOffset).toBe(25);
});

it("does not advance the checkpoint when page persistence fails", async () => {
  const state = createStore(25);
  await expect(runSourceSyncPage(
    { sourceId: 7, pageSize: 25 },
    {
      store: state.store,
      fetchPage: async ({ offset }) => {
        expect(offset).toBe(25);
        return { records: [{ id: "row-2" }], nextOffset: 50 };
      },
      persistPage: async () => {
        throw new Error("database unavailable");
      },
      now,
    },
  )).rejects.toThrow("database unavailable");

  expect(state.events).toContain("fail");
  expect(state.events).not.toContain("commit");
  expect(state.failureCodes).toEqual(["PAGE_PERSIST_FAILED"]);
  expect(state.resumeOffset).toBe(25);
});

it("rejects a page whose next offset does not advance before requesting another page", async () => {
  const state = createStore();
  const fetchPage = vi.fn(async ({ offset }: { sourceId: number; offset: number; limit: number }) => ({
    records: [{ id: "row-1" }],
    nextOffset: offset,
  }));
  const persistPage = vi.fn(async () => {});

  await expect(runSourceSyncPages(
    { sourceId: 7, pageSize: 25 },
    {
      store: state.store,
      fetchPage,
      persistPage,
      now,
    },
  )).rejects.toThrow("siguiente offset inválido");

  expect(fetchPage).toHaveBeenCalledTimes(1);
  expect(persistPage).not.toHaveBeenCalled();
  expect(state.events).not.toContain("commit");
  expect(state.failureCodes).toEqual(["PAGE_INVALID"]);
  expect(state.resumeOffset).toBe(0);
});

it("resumes from the last confirmed offset", async () => {
  const state = createStore(50);
  const result = await runSourceSyncPage(
    { sourceId: 7, pageSize: 25 },
    {
      store: state.store,
      fetchPage: async ({ offset }) => ({
        records: [{ id: "row-3" }],
        nextOffset: offset + 25,
      }),
      persistPage: async () => {},
      now,
    },
  );

  expect(result.pageOffset).toBe(50);
  expect(state.offsets).toEqual([50]);
  expect(state.resumeOffset).toBe(75);
});

it("replays an uncheckpointed page without duplicating persisted records", async () => {
  const state = createStore(25);
  const persisted = new Map<string, { id: string }>();
  const fetchOffsets: number[] = [];
  state.failNextCommit();

  const run = () => runSourceSyncPage(
    { sourceId: 7, pageSize: 25 },
    {
      store: state.store,
      fetchPage: async ({ offset }) => {
        fetchOffsets.push(offset);
        return { records: [{ id: "stable-source-row" }], nextOffset: null };
      },
      persistPage: async ({ records }) => {
        for (const record of records) persisted.set(record.id, record);
      },
      now,
    },
  );

  await expect(run()).rejects.toThrow("checkpoint write failed");
  await run();

  expect(fetchOffsets).toEqual([25, 25]);
  expect(persisted.size).toBe(1);
  expect(state.failureCodes).toEqual(["CHECKPOINT_WRITE_FAILED"]);
  expect(state.resumeOffset).toBe(0);
});
