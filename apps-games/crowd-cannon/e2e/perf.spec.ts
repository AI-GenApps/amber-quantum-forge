import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { EVIDENCE, shot, viewportName, waitArena } from "./helpers";

interface PerfReport {
  frames: number;
  avgFrameMs: number;
  p95FrameMs: number;
  avgSimMs: number;
  avgRenderMs: number;
  maxGlims: number;
  maxEnemies: number;
}

const WARM_UP_MS = 2500;
const MEASURE_MS = 8000;
/** The acceptance budget for the stress level: average frame time in headless Chromium. */
const BUDGET_MS = 20;

test("stress level: 400 friendly units and 200 enemies keep the average frame under 20 ms", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?e2e&stress=1&perf");
  await expect(page.locator("[data-screen='battle']")).toBeVisible();
  await waitArena(page);
  await page.waitForTimeout(WARM_UP_MS);
  await page.evaluate(() =>
    (window as unknown as { __cc: { resetPerf(): void } }).__cc.resetPerf(),
  );
  await page.waitForTimeout(MEASURE_MS / 2);
  await shot(page, info, "stress");
  await page.waitForTimeout(MEASURE_MS / 2);
  const report = await page.evaluate(() =>
    (window as unknown as { __cc: { perf(): PerfReport | null } }).__cc.perf(),
  );
  if (!report) throw new Error("no perf report");
  const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "unknown";
  });
  const scale = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".cc-arena canvas");
    return canvas ? canvas.width / canvas.clientWidth : 0;
  });
  mkdirSync(EVIDENCE, { recursive: true });
  const lines = [
    `viewport: ${viewportName(info)}`,
    `renderer: ${renderer}`,
    `final render scale: ${scale.toFixed(2)} (device pixel ratio ${await page.evaluate(() => devicePixelRatio)})`,
    `frames measured: ${report.frames}`,
    `max friendly units: ${report.maxGlims}`,
    `max enemy units: ${report.maxEnemies}`,
    `average frame time: ${report.avgFrameMs.toFixed(2)} ms (budget ${BUDGET_MS} ms)`,
    `p95 frame time: ${report.p95FrameMs.toFixed(2)} ms`,
    `average sim cost per frame: ${report.avgSimMs.toFixed(3)} ms`,
    `average render-submit cost per frame: ${report.avgRenderMs.toFixed(3)} ms`,
  ];
  writeFileSync(join(EVIDENCE, `perf-${viewportName(info)}.txt`), `${lines.join("\n")}\n`);
  console.log(lines.join("\n"));
  expect(errors).toEqual([]);
  // The stress level really is stressful.
  expect(report.maxGlims).toBeGreaterThan(300);
  expect(report.maxEnemies).toBeGreaterThan(120);
  expect(report.frames).toBeGreaterThan(60);
  expect(report.avgFrameMs).toBeLessThanOrEqual(BUDGET_MS);
});
