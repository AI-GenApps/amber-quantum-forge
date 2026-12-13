// Real-browser play-through for Tide Tiles. Run from apps-games/tide-tiles with Bun:
//   bun test/tools/play-audit.mjs [--shots <dir>] [--json <file>]
// Plays with the keyboard and with touch, checks slide/merge/spawn animation, the tide, reduced motion,
// resume after a reload, game over and that nothing is requested from the network. Exit code 1 on a failure.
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

const server = await createServer({
  root: join(import.meta.dirname, "..", ".."),
  logLevel: "silent",
  server: { port: 4132, strictPort: false, host: "127.0.0.1" },
});
await server.listen();
const base = `http://127.0.0.1:${server.config.server.port}/`;
const browser = await chromium.launch();
const checks = [];
const check = (name, ok, detail = "") => {
  checks.push({ name, ok: Boolean(ok), detail: String(detail) });
};
const external = [];
const KEYS = ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"];

const newPage = async (options = {}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    ...options,
  });
  const page = await context.newPage();
  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith(base) && !url.startsWith("data:") && !url.startsWith("blob:"))
      external.push(url);
  });
  return { context, page };
};
const startGame = async (page) => {
  await page.goto(base);
  await page.waitForSelector('[data-screen="onboarding"]');
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: "New game" }).click();
  await page.waitForSelector("[data-board]");
};
const stat = (page, id) => page.locator(`[data-stat='${id}'] .tt-stat-value`).first().textContent();
const shot = async (page, name) => {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
};

// 1. Animation: a merge shows a ghost, a merged tile and a burst; they clear after the slide.
{
  const { context, page } = await newPage();
  await startGame(page);
  let merged = false;
  for (let i = 0; i < 80 && !merged; i += 1) {
    await page.keyboard.press(KEYS[i % 4]);
    await page.waitForTimeout(15);
    merged = (await page.locator(".tt-tile--ghost").count()) > 0;
  }
  check("a merge leaves ghost tiles while sliding", merged);
  if (merged) {
    check(
      "merged tile and burst appear",
      (await page.locator(".tt-tile--merged").count()) > 0 &&
        (await page.locator(".tt-burst").count()) > 0,
    );
    await shot(page, "motion-merge");
    await page.waitForTimeout(900);
    check(
      "ghosts and bursts clear after the animation",
      (await page.locator(".tt-tile--ghost, .tt-burst").count()) === 0,
    );
  }
  const sliding = await page.evaluate(() => {
    const el = document.querySelector(".tt-tile");
    return el ? getComputedStyle(el).transitionDuration : "";
  });
  check("tiles slide with a CSS transition", sliding !== "" && sliding !== "0s", sliding);

  // 2. The tide rises on the 8th swipe.
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Restart run" }).click();
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await page.waitForTimeout(150);
  const before = await page.locator(".tt-board").getAttribute("data-tide");
  let swipes = 0;
  for (let i = 0; i < 400 && swipes < 8; i += 1) {
    await page.keyboard.press(KEYS[i % 4]);
    await page.waitForTimeout(10);
    swipes = Number(await stat(page, "swipes"));
  }
  await page.waitForTimeout(600);
  const after = await page.locator(".tt-board").getAttribute("data-tide");
  check(
    "the tide is out at the start and one row up after 8 swipes",
    before === "0" && after === "1",
    `${before} -> ${after}`,
  );
  const frozen = await page.locator(".tt-tile--frozen").count();
  const bottomRow = await page
    .locator(".tt-tile:not(.tt-tile--ghost)")
    .evaluateAll((els) => els.filter((el) => Number(el.getAttribute("data-cell")) >= 12).length);
  check(
    "exactly the tiles in the bottom row are marked frozen",
    frozen === bottomRow,
    `${frozen} frozen, ${bottomRow} in the bottom row`,
  );
  await shot(page, "tide-risen");

  // 3. Touch swipe through real pointer events.
  const box = await page.locator("[data-board]").boundingBox();
  const swipesBefore = Number(await stat(page, "swipes"));
  let touched = false;
  for (const [dx, dy] of [
    [-90, 0],
    [0, 90],
    [90, 0],
    [0, -90],
  ]) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx / 2, box.y + box.height / 2 + dy / 2, {
      steps: 3,
    });
    await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(40);
    if (Number(await stat(page, "swipes")) > swipesBefore) touched = true;
  }
  check("a pointer drag moves the tiles", touched);

  // 4. Resume after a reload.
  const score = await stat(page, "score");
  const swipeCount = await stat(page, "swipes");
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForSelector('[data-screen="home"]');
  await page.getByRole("button", { name: "Continue run" }).click();
  await page.waitForSelector("[data-board]");
  check(
    "a reload resumes the same run",
    (await stat(page, "score")) === score && (await stat(page, "swipes")) === swipeCount,
    `${score}/${swipeCount}`,
  );
  await shot(page, "resumed");

  // 5. Play to the end.
  for (let i = 0; i < 2000 && (await page.locator("[data-result]").count()) === 0; i += 1) {
    await page.keyboard.press(KEYS[i % 4]);
    await page.waitForTimeout(4);
  }
  check("the run ends in a result sheet", (await page.locator("[data-result]").count()) === 1);
  await shot(page, "game-over");
  await context.close();
}

// 6. Reduced motion: no ghosts, no bursts, no slide transition.
{
  const { context, page } = await newPage({ reducedMotion: "reduce" });
  await startGame(page);
  let ghosts = 0;
  let bursts = 0;
  for (let i = 0; i < 60; i += 1) {
    await page.keyboard.press(KEYS[i % 4]);
    await page.waitForTimeout(10);
    ghosts += await page.locator(".tt-tile--ghost").count();
    bursts += await page.locator(".tt-burst").count();
  }
  const slide = await page.evaluate(() => {
    const el = document.querySelector(".tt-tile");
    return el ? getComputedStyle(el).transitionDuration : "";
  });
  check("reduced motion: no ghosts or bursts", ghosts === 0 && bursts === 0, `${ghosts}/${bursts}`);
  check("reduced motion: the slide transition is off", Number.parseFloat(slide) < 0.001, slide);
  await context.close();
}

await browser.close();
await server.close();
check("no request leaves the app", external.length === 0, external.join(", "));
const failed = checks.filter((c) => !c.ok);
const report = { checks, failed: failed.length };
if (jsonOut) writeFileSync(jsonOut, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
process.exit(failed.length > 0 ? 1 : 0);
