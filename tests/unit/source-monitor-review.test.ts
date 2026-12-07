import { expect, it, vi } from "vitest";
import { sourceMonitorTargets } from "../../src/services/source-monitor";
import {
  listPendingSourceMonitorReviews,
  recordSourceMonitorReview,
} from "../../src/repositories/source-monitor";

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

it("rejects unapproved sources and multiline notes before touching the database", async () => {
  const db = database();
  const input = {
    sourceKey: "unknown-source",
    decision: "no_catalog_change",
    note: "Se revisó la fuente.",
    reviewedBy: "siuuAndres",
    workflowRunId: "123456789",
  };

  await expect(recordSourceMonitorReview(db, input)).rejects.toThrow(
    "La fuente no pertenece a la lista aprobada para revisión.",
  );
  await expect(recordSourceMonitorReview(db, {
    ...input,
    sourceKey: target.sourceKey,
    note: "Nota uno\nNota dos",
  })).rejects.toThrow("La nota de revisión debe ser una línea de entre 1 y 500 caracteres.");
  expect(db.execute).not.toHaveBeenCalled();
});

it("reports which local migration is missing before recording a review", async () => {
  const db = database([{ state_relation: "source_monitor_state", reviews_relation: null }]);

  await expect(recordSourceMonitorReview(db, {
    sourceKey: target.sourceKey,
    decision: "no_catalog_change",
    note: "Se verificó la fuente.",
    reviewedBy: "siuuAndres",
    workflowRunId: "123456789",
  })).rejects.toThrow("Aplica la migración 0018 antes de registrar decisiones de revisión.");
  expect(db.execute).toHaveBeenCalledOnce();
});
