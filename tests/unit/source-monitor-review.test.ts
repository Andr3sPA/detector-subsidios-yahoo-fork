import { expect, it, vi } from "vitest";
import { sourceMonitorTargets } from "../../src/services/source-monitor";
import { listPendingSourceMonitorReviews } from "../../src/repositories/source-monitor";

const target = sourceMonitorTargets[0];
const observedAt = new Date("2026-12-07T17:00:00.000Z");
const lastChangeAt = new Date("2026-12-07T16:00:00.000Z");

function database(...results: unknown[]) {
  return {
    execute: vi.fn(async () => results.shift()),
  };
}

it("reports an unavailable queue when migration 0016 has not been applied", async () => {
  const db = database([{ relation_name: null }]);

  await expect(listPendingSourceMonitorReviews(db)).resolves.toEqual({ kind: "unconfigured" });
  expect(db.execute).toHaveBeenCalledOnce();
});

it("lists only approved pending source metadata for human review", async () => {
  const db = database(
    [{ relation_name: "source_monitor_state" }],
    [{
      source_key: target.sourceKey,
      canonical_url: target.canonicalUrl,
      http_status: 200,
      observed_at: observedAt,
      last_change_at: lastChangeAt,
    }],
  );

  await expect(listPendingSourceMonitorReviews(db)).resolves.toEqual({
    kind: "ready",
    reviews: [{
      sourceKey: target.sourceKey,
      name: target.name,
      datasetUrl: target.datasetUrl,
      httpStatus: 200,
      observedAt,
      lastChangeAt,
    }],
  });
  expect(db.execute).toHaveBeenCalledTimes(2);
});

it("rejects a pending row whose official endpoint differs from the approved target", async () => {
  const db = database(
    [{ relation_name: "source_monitor_state" }],
    [{
      source_key: target.sourceKey,
      canonical_url: "https://example.com/changed",
      http_status: 200,
      observed_at: observedAt,
      last_change_at: lastChangeAt,
    }],
  );

  await expect(listPendingSourceMonitorReviews(db)).rejects.toThrow(
    "La fuente guardada en la cola del monitor no coincide con la lista aprobada.",
  );
});
