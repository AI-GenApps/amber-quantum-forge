import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";
import { contactSheet } from "./layout/sheet";
import { tour } from "./layout/tour";
import type { Browser, Finding, Playwright, Viewport } from "./layout/types";

/**
 * Real-browser layout audit. Run it with Bun so Playwright resolves without being a dependency:
 *   bun --install=fallback scripts/layout-check.ts [--shots <dir>] [--deep] [--json]
 * Exit codes: 0 pass, 1 findings, 3 no browser available.
 */
export const VIEWPORTS: readonly Viewport[] = [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 900, height: 1000 },
  { width: 1000, height: 1366 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
];

const PLAYWRIGHT = "playwright@1.66.0";

const arg = (name: string): string | null => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? (process.argv[index + 1] ?? null) : null;
};

const loadPlaywright = async (): Promise<Playwright | null> => {
  try {
    return (await import(PLAYWRIGHT)) as Playwright;
  } catch {
    return null;
  }
};

const launch = async (pw: Playwright): Promise<Browser | null> => {
  const executablePath = process.env.CHESS_BROWSER;
  try {
    return await pw.chromium.launch(executablePath ? { executablePath } : undefined);
  } catch {
    return null;
  }
};

const main = async (): Promise<number> => {
  const pw = await loadPlaywright();
  const browser = pw === null ? null : await launch(pw);
  if (browser === null) {
    console.error("no chromium available (run: bunx playwright install chromium)");
    return 3;
  }
  const root = join(import.meta.dirname, "..");
  const server = await createServer({
    root,
    logLevel: "silent",
    server: { port: 4027, strictPort: false, host: "127.0.0.1" },
  });
  await server.listen();
  const address = server.httpServer?.address();
  const port = typeof address === "object" && address !== null ? address.port : 4027;
  const shotDir = arg("--shots");
  const findings: Finding[] = [];
  try {
    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
      findings.push(
        ...(await tour(page, viewport, {
          baseUrl: `http://127.0.0.1:${port}`,
          shotDir,
          deep: process.argv.includes("--deep"),
        })),
      );
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  const report = { viewports: VIEWPORTS, findings };
  if (shotDir !== null) {
    mkdirSync(shotDir, { recursive: true });
    writeFileSync(join(shotDir, "layout-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  }
  if (shotDir !== null) {
    const screens = process.argv.includes("--deep")
      ? [
          "home",
          "setup",
          "game",
          "pass",
          "settings",
          "stats",
          "history",
          "about",
          "howto",
          "chapters",
          "daily",
        ]
      : ["home", "setup", "game"];
    await contactSheet(
      shotDir,
      ["home", "setup", "game"],
      VIEWPORTS.map((viewport) => viewport.width),
      join(shotDir, "contact-sheet.png"),
    );
    if (screens.length > 3) {
      await contactSheet(
        shotDir,
        screens.slice(3),
        VIEWPORTS.map((viewport) => viewport.width),
        join(shotDir, "contact-sheet-more.png"),
      );
    }
  }
  if (process.argv.includes("--json")) console.log(JSON.stringify(report));
  else if (findings.length === 0) console.log(`layout ok at ${VIEWPORTS.length} viewports`);
  else for (const f of findings) console.error(`${f.viewport} ${f.screen} ${f.rule}: ${f.detail}`);
  return findings.length === 0 ? 0 : 1;
};

if (existsSync(join(import.meta.dirname, "..", "package.json"))) process.exit(await main());
