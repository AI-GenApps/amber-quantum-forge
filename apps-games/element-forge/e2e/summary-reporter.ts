import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { FullResult, Reporter, TestCase, TestResult } from "@playwright/test/reporter";

const EVIDENCE = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/merge-games/element-forge/G5",
);

interface Row {
  readonly project: string;
  readonly title: string;
  readonly status: string;
  readonly ms: number;
}

/** Writes `report-summary.txt` next to the screenshots: one line per test and project. */
export default class SummaryReporter implements Reporter {
  private readonly rows: Row[] = [];

  onTestEnd(test: TestCase, result: TestResult): void {
    this.rows.push({
      project: test.parent.project()?.name ?? "",
      title: test.title,
      status: result.status,
      ms: result.duration,
    });
  }

  onEnd(result: FullResult): void {
    const failed = this.rows.filter((row) => row.status !== "passed").length;
    const lines = [
      "Element Forge Playwright run",
      `Overall: ${result.status}. ${this.rows.length} tests, ${this.rows.length - failed} passed, ${failed} not passed.`,
      "",
      ...this.rows.map(
        (row) =>
          `${row.status.padEnd(7)} ${row.project.padEnd(18)} ${(row.ms / 1000).toFixed(1).padStart(6)}s  ${row.title}`,
      ),
      "",
    ];
    mkdirSync(EVIDENCE, { recursive: true });
    writeFileSync(join(EVIDENCE, "report-summary.txt"), lines.join("\n"));
  }
}
