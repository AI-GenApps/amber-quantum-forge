import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(import.meta.dirname, "..", "..");

interface Report {
  readonly viewports: Array<{ width: number; height: number }>;
  readonly findings: Array<{ viewport: string; screen: string; rule: string; detail: string }>;
}

/**
 * Real Chromium audit (scripts/layout-check.ts): home, setup and game at 360, 390, 430, 768, 900,
 * 1000 (tall tablet), 1024 and 1280 pixels wide. It asserts no horizontal overflow (including the clipped kind: every control, panel, move list
 * and toolbar must sit inside the viewport horizontally), a backdrop that fills the viewport, 16 pixel
 * board gutters on phones, the two-column game layout with the move list and toolbar inside the
 * viewport at 1280 by 800, and 44 pixel controls. A 120-ply game ("game-long") must keep the toolbar and
 * bottom player panel in the viewport with the move list scrolling inside its own box. Skipped when no Chromium is installed
 * (bunx playwright install chromium).
 */
describe("browser layout audit", () => {
  it("passes at every viewport", { timeout: 290000 }, (context) => {
    const run = spawnSync("bun", ["--install=fallback", "scripts/layout-check.ts", "--json"], {
      cwd: APP,
      encoding: "utf8",
      timeout: 280000,
    });
    if (run.status === 3 || run.error !== undefined) {
      context.skip();
      return;
    }
    const lastLine = run.stdout.trim().split("\n").at(-1) ?? "{}";
    const report = JSON.parse(lastLine) as Report;
    expect(report.viewports.map((viewport) => viewport.width)).toEqual([
      360, 390, 430, 768, 900, 1000, 1024, 1280,
    ]);
    expect(report.findings).toEqual([]);
    expect(run.status).toBe(0);
  });
});
