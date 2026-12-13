// Real-browser layout audit for Tide Tiles. Run from apps-games/tide-tiles with Bun:
//   bun test/tools/layout-audit.mjs [--shots <dir>] [--json <file>]
// Checks every screen at several viewports for horizontal overflow and for touch targets under 44px,
// and saves a screenshot of each. Exit code 1 when anything is found.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : null;
};
const shots = arg("--shots");
const jsonOut = arg("--json");
if (shots) mkdirSync(shots, { recursive: true });

const VIEWPORTS = [
  { name: "360x640", width: 360, height: 640 },
  { name: "360x780", width: 360, height: 780 },
  { name: "430x932", width: 430, height: 932 },
  { name: "812x375-landscape", width: 812, height: 375 },
  { name: "768x1024-tablet", width: 768, height: 1024 },
  { name: "1280x800-desktop", width: 1280, height: 800 },
];

const server = await createServer({
  root: join(import.meta.dirname, "..", ".."),
  logLevel: "silent",
  server: { port: 4131, strictPort: false, host: "127.0.0.1" },
});
await server.listen();
const base = `http://127.0.0.1:${server.config.server.port}/`;
const browser = await chromium.launch();
const findings = [];
const requests = [];

const measure = async (page, label) => {
  const result = await page.evaluate(() => {
    const doc = document.documentElement;
    const overflow = Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth;
    const small = [];
    const hit = 'button, [role="switch"], a[href], input, select';
    for (const el of document.querySelectorAll(hit)) {
      if (el.closest(".tt-sr, .tt-pad:not(:focus-within)")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.width < 43.5 || r.height < 43.5) {
        small.push(
          `${el.tagName.toLowerCase()}[${el.getAttribute("aria-label") || el.textContent.trim().slice(0, 24)}] ${Math.round(r.width)}x${Math.round(r.height)}`,
        );
      }
    }
    const wide = [];
    for (const el of document.querySelectorAll("main *")) {
      if (el.closest(".tt-sr, .tt-backdrop")) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1)) {
        wide.push(
          `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)} ${Math.round(r.left)}..${Math.round(r.right)}`,
        );
      }
    }
    return { overflow, small, wide: wide.slice(0, 5) };
  });
  if (result.overflow > 0) findings.push(`${label}: horizontal overflow ${result.overflow}px`);
  for (const item of result.small) findings.push(`${label}: target under 44px: ${item}`);
  for (const item of result.wide) findings.push(`${label}: outside viewport: ${item}`);
};

const click = async (page, name) => {
  await page.getByRole("button", { name, exact: false }).first().click();
  await page.waitForTimeout(120);
};

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    hasTouch: true,
  });
  const page = await context.newPage();
  page.on("request", (req) => {
    if (
      !req.url().startsWith(base) &&
      !req.url().startsWith("data:") &&
      !req.url().startsWith("blob:")
    )
      requests.push(req.url());
  });
  const snap = async (screen) => {
    const label = `${vp.name} ${screen}`;
    await measure(page, label);
    if (shots) await page.screenshot({ path: join(shots, `${vp.name}-${screen}.png`) });
  };
  await page.goto(base);
  await page.waitForSelector('[data-screen="onboarding"]');
  await snap("onboarding");
  await click(page, "Skip");
  await page.waitForSelector('[data-screen="home"]');
  await snap("home");
  await click(page, "New game");
  await page.waitForSelector('[data-screen="game"] [data-board]');
  for (const key of [
    "ArrowLeft",
    "ArrowDown",
    "ArrowRight",
    "ArrowUp",
    "ArrowLeft",
    "ArrowDown",
    "ArrowRight",
    "ArrowUp",
    "ArrowLeft",
    "ArrowDown",
  ]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(500);
  await snap("game");
  await click(page, "Menu");
  await snap("game-menu");
  await click(page, "Home");
  await page.waitForSelector('[data-screen="home"]');
  await page.locator("[data-daily-card]").click();
  await page.waitForSelector('[data-screen="daily"]');
  await snap("daily");
  await click(page, "Back");
  for (const [name, screen] of [
    ["Statistics", "stats"],
    ["How to play", "howto"],
    ["Settings", "settings"],
  ]) {
    await page.getByRole("button", { name, exact: false }).first().click();
    await page.waitForSelector(`[data-screen="${screen}"]`);
    await snap(screen);
    await click(page, "Back");
  }
  await page.getByRole("button", { name: "Credits" }).click();
  await page.waitForSelector('[data-screen="credits"]');
  await snap("credits");
  await context.close();
}
await browser.close();
await server.close();
const report = { viewports: VIEWPORTS.map((v) => v.name), findings, externalRequests: requests };
if (jsonOut) writeFileSync(jsonOut, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
process.exit(findings.length > 0 || requests.length > 0 ? 1 : 0);
