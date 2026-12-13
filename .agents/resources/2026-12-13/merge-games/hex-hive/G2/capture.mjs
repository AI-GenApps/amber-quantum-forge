// Evidence capture for hex-hive G2. Run with the dev server up (bunx vite --port 4032) from apps-games/hex-hive:
//   node <this file> <output dir>
import { writeFileSync } from "node:fs";
import { chromium } from "/Users/ashutosh/Dev/W3DevMobile/aqf-wt/merge-hex-hive/apps-games/hex-hive/node_modules/@playwright/test/index.mjs";

const out = process.argv[2];
const URL = "http://127.0.0.1:4032/";
const report = { overflow: [], smallTargets: [], errors: [], offsiteRequests: [], flows: {} };
const browser = await chromium.launch();

const viewports = {
  "phone-360": { width: 360, height: 740 },
  "phone-430": { width: 430, height: 932 },
  "landscape-844": { width: 844, height: 390 },
  "tablet-820": { width: 820, height: 1180 },
  "desktop-1280": { width: 1280, height: 800 },
};

async function audit(page, label) {
  const m = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
    app: document.getElementById("app").scrollWidth,
    appCw: document.getElementById("app").clientWidth,
    small: [...document.querySelectorAll("button")]
      .map((b) => ({
        text: (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 30),
        r: b.getBoundingClientRect(),
      }))
      .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
      .map(({ text, r }) => `${text} ${Math.round(r.width)}x${Math.round(r.height)}`),
  }));
  if (m.sw > m.cw || m.app > m.appCw) report.overflow.push({ label, sw: m.sw, cw: m.cw, app: m.app, appCw: m.appCw });
  if (m.small.length) report.smallTargets.push({ label, small: m.small });
}

async function newPage(name, opts = {}) {
  const ctx = await browser.newContext({
    viewport: viewports[name],
    deviceScaleFactor: 2,
    hasTouch: name !== "desktop-1280",
    ...opts,
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") report.errors.push(m.text());
  });
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith("http://127.0.0.1:4032") && !u.startsWith("data:")) report.offsiteRequests.push(u);
  });
  return { ctx, page };
}

const go = async (page, label) => {
  await page.getByRole("button", { name: label, exact: true }).first().click();
  await page.waitForTimeout(120);
};
const back = async (page) => {
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.waitForTimeout(120);
};

// 1. Every screen at every viewport: overflow, targets, screenshot.
for (const name of Object.keys(viewports)) {
  const { ctx, page } = await newPage(name);
  await page.goto(URL);
  await page.waitForSelector("[data-screen='onboarding']");
  await audit(page, `${name}/onboarding`);
  if (name === "phone-360" || name === "desktop-1280") await page.screenshot({ path: `${out}/onboarding-${name}.png` });
  await go(page, "Skip");
  await page.waitForSelector("[data-screen='home']");
  await audit(page, `${name}/home`);
  await page.screenshot({ path: `${out}/home-${name}.png` });
  for (const screen of ["Daily hive", "How to play", "Stats", "Settings", "Credits"]) {
    await page.locator("nav button", { hasText: screen }).first().click();
    await page.waitForTimeout(150);
    await audit(page, `${name}/${screen}`);
    if (name === "phone-360") {
      await page.screenshot({ path: `${out}/${screen.toLowerCase().replace(/ /g, "-")}-${name}.png` });
    }
    await back(page);
  }
  await page.getByRole("button", { name: "New game" }).click();
  await page.waitForSelector("[data-screen='game']");
  for (const k of ["e", "d", "s", "a", "q", "w", "e", "d", "s", "a"]) {
    await page.keyboard.press(k);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(400);
  await audit(page, `${name}/game`);
  await page.screenshot({ path: `${out}/game-${name}.png` });
  await ctx.close();
}

// 2. Phone: pad on, high contrast, game menu.
{
  const { ctx, page } = await newPage("phone-360");
  await page.goto(URL);
  await go(page, "Skip");
  await page.locator("nav button", { hasText: "Settings" }).click();
  for (const label of ["On-screen direction buttons", "High contrast"]) {
    await page.getByRole("switch", { name: label }).click();
  }
  await audit(page, "phone-360/settings-after-toggles");
  await page.screenshot({ path: `${out}/settings-contrast-phone-360.png` });
  await back(page);
  await page.getByRole("button", { name: "New game" }).click();
  for (let i = 0; i < 60; i += 1) {
    await page.keyboard.press("edsaqw"[i % 6]);
    await page.waitForTimeout(8);
  }
  await page.waitForTimeout(400);
  await audit(page, "phone-360/game-pad-contrast");
  await page.screenshot({ path: `${out}/game-pad-high-contrast-phone-360.png` });
  await page.getByRole("button", { name: "Game menu" }).click();
  await page.screenshot({ path: `${out}/game-menu-phone-360.png` });
  await ctx.close();
}

// 3. Pointer swipes and a mouse drag change the board; a reload resumes the same game.
{
  const { ctx, page } = await newPage("phone-360");
  await page.goto(URL);
  await go(page, "Skip");
  await page.getByRole("button", { name: "New game" }).click();
  await page.waitForSelector("[data-testid='board']");
  const box = await page.locator("[data-testid='board']").boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const movesOf = async () =>
    Number((await page.locator(".hh-stat").nth(2).locator(".hh-stat-value").textContent()) ?? -1);
  const swipe = (dx, dy) =>
    page.evaluate(
      ([x, y, mx, my]) => {
        const el = document.querySelector("[data-testid='board']");
        const ev = (px, py, type) =>
          new PointerEvent(type, { clientX: px, clientY: py, pointerId: 7, pointerType: "touch", bubbles: true, isPrimary: true });
        el.dispatchEvent(ev(x, y, "pointerdown"));
        el.dispatchEvent(ev(x + mx, y + my, "pointerup"));
      },
      [cx, cy, dx, dy],
    );
  const angles = { NE: -30, SE: 30, S: 90, SW: 150, NW: 210, N: 270 };
  const seen = {};
  for (const [name, deg] of Object.entries(angles)) {
    const before = await movesOf();
    const rad = (deg * Math.PI) / 180;
    await swipe(Math.cos(rad) * 70, Math.sin(rad) * 70);
    await page.waitForTimeout(250);
    seen[name] = (await movesOf()) - before; // 1 when it slid, 0 when nothing could move that way
  }
  const beforeMouse = await movesOf();
  for (const dir of [
    [0, 80],
    [0, -80],
    [80, 0],
    [-80, 0],
  ]) {
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + dir[0], cy + dir[1], { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
  }
  const afterMouse = await movesOf();
  const before = afterMouse;
  const label = (els) => els.map((e) => e.getAttribute("aria-label")).sort();
  const tilesBefore = await page.locator(".hh-tile[role='img']").evaluateAll(label);
  await page.reload();
  await page.waitForSelector("[data-screen='home']");
  const continueText = await page.locator("nav button", { hasText: "Continue" }).textContent();
  await page.locator("nav button", { hasText: "Continue" }).click();
  await page.waitForSelector("[data-testid='board']");
  const after = await movesOf();
  const tilesAfter = await page.locator(".hh-tile[role='img']").evaluateAll(label);
  report.flows.swipe = { seen, mouseMoves: afterMouse - beforeMouse };
  report.flows.resume = {
    movesBefore: before,
    movesAfter: after,
    sameTiles: JSON.stringify(tilesBefore) === JSON.stringify(tilesAfter),
    continueText,
  };
  await page.keyboard.press("e");
  await page.keyboard.press("d");
  await page.waitForTimeout(70);
  await page.screenshot({ path: `${out}/game-mid-animation-phone-360.png` });
  await ctx.close();
}

// 4. Play a daily to the end by keyboard: result sheet, one attempt, stats.
{
  const { ctx, page } = await newPage("phone-360", { reducedMotion: "reduce" });
  await page.goto(URL);
  await go(page, "Skip");
  await page.locator("nav button", { hasText: "Daily hive" }).click();
  await page.getByRole("button", { name: "Play today's board" }).click();
  await page.waitForSelector("[data-testid='board']");
  let n = 0;
  while ((await page.locator("[role='dialog']").count()) === 0 && n < 4000) {
    await page.keyboard.press("edsaqw"[n % 6]);
    n += 1;
  }
  await page.waitForSelector("[role='dialog']");
  await page.screenshot({ path: `${out}/daily-result-sheet-phone-360.png` });
  await audit(page, "phone-360/result-sheet");
  await page.getByRole("button", { name: "Home" }).click();
  await page.locator("nav button", { hasText: "Daily hive" }).click();
  const canReplay = await page.getByRole("button", { name: "Play today's board" }).count();
  await page.screenshot({ path: `${out}/daily-done-phone-360.png` });
  await back(page);
  await page.locator("nav button", { hasText: "Stats" }).click();
  await page.screenshot({ path: `${out}/stats-after-daily-phone-360.png` });
  report.flows.daily = {
    keyPresses: n,
    replayButtonsAfterFinishing: canReplay,
    stats: await page.locator("[data-testid='stats']").textContent(),
  };
  await ctx.close();
}

writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
