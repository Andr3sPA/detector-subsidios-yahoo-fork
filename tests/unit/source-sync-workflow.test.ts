import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { MAX_SOURCE_SYNC_PAGES_PER_RUN } from "../../src/services/source-sync-runner";

const workflow = await readFile(
  new URL("../../.github/workflows/source-sync.yml", import.meta.url),
  "utf8",
);

it("schedules the admitted sources at their documented cadences", () => {
  expect(workflow).toContain('cron: "17 12 * * 1"');
  expect(workflow).toContain('cron: "17 12 1 * *"');
  expect(workflow).toContain('cron: "17 12 15 * *"');
  expect(workflow).toContain('cron: "17 13 15 * *"');
  expect(workflow).toContain("github.event.schedule == '17 12 * * 1'");
  expect(workflow).toContain("github.event.schedule == '17 12 1 * *'");
  expect(workflow).toContain("github.event.schedule == '17 12 15 * *'");
  expect(workflow).toContain("github.event.schedule == '17 13 15 * *'");
  expect(workflow.match(/github\.ref == 'refs\/heads\/main'/g)).toHaveLength(5);
});

it("runs only the bounded sync scripts with a capped execution time", () => {
  expect(workflow.match(/run: npm run sources:sync:/g)).toHaveLength(3);
  expect(workflow).toContain("run: npm run sources:sync:minvivienda");
  expect(workflow).toContain("run: npm run sources:sync:suit");
  expect(workflow).toContain("run: npm run sources:sync:inder");
  expect(workflow).toContain("run: npm run sources:monitor");
  expect(workflow.match(/timeout-minutes: 10/g)).toHaveLength(5);
  expect(MAX_SOURCE_SYNC_PAGES_PER_RUN).toBe(3);
  expect(workflow).not.toContain("db:migrate");
});

it("keeps the monthly monitor manually selectable apart from concurrent source syncs", () => {
  const monitorJobStart = workflow.indexOf("  source-monitor:");
  expect(monitorJobStart).toBeGreaterThanOrEqual(0);
  const monitorJob = workflow.slice(monitorJobStart);
  expect(monitorJob).toContain("inputs.source == 'monitor'");
  expect(monitorJob).not.toContain("inputs.source == 'both'");
});

it("checks DATABASE_URL without printing it and passes the token only to sync steps", () => {
  expect(workflow.match(/Configure DATABASE_URL in GitHub Actions secrets\./g)).toHaveLength(5);
  expect(workflow.match(/^          DATABASE_URL: \$\{\{ secrets\.DATABASE_URL \}\}$/gm))
    .toHaveLength(10);
  expect(workflow.match(/^          SOCRATA_APP_TOKEN: \$\{\{ secrets\.SOCRATA_APP_TOKEN \}\}$/gm))
    .toHaveLength(3);
  expect(workflow).not.toMatch(/(?:echo|printf)[^\n]*\$\{\{ secrets\./);
  expect(workflow).toContain("cancel-in-progress: false");
});
