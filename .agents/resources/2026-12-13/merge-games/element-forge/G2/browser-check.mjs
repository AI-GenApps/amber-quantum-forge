// Real-browser check for G2. Run with the dev server up (bunx vite --port 4035) from apps-games/element-forge:
//   node <this file> [outDir]
// It plays the game, checks overflow, tap targets, contrast of rendered text, reduced motion,
// reload/resume, the daily one-attempt rule and that no request leaves localhost.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../../../../..");
const require = createRequire(join(root, "apps-games/element-forge/package.json"));
const { chromium } = require("@playwright/test");

const BASE = "http://127.0.0.1:4035/";
const out = process.argv[2] ?? here;
mkdirSync(join(out, "shots"), { recursive: true });
const report = { viewports: [], checks: [], external: [], errors: [] };
const check = (name, ok, detail = "") => {
  report.checks.push({ name, ok, detail });
  if (!ok) console.log("FAIL", name, detail);
};

const VIEWPORTS = [
  ["phone-360x640", 360, 640],
  ["phone-360x740", 360, 740],
  ["phone-390x844", 390, 844],
  ["phone-430x932", 430, 932],
  ["landscape-844x390", 844, 390],
  ["tablet-768x1024", 768, 1024],
  ["desktop-1280x800", 1280, 800],
  ["desktop-1440x900", 1440, 900],
];

const browser = await chromium.launch();

const measure = (page) =>
  page.evaluate(() => {
    const vw = window.innerWidth;
    const outlet = document.querySelector(".ef-outlet");
    const small = [];
    const sel = "button, [role=switch], a[href], [role=tab], input, select";
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.width < 44 || r.height < 44) small.push(`${el.tagName} ${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const wide = [];
    for (const el of document.querySelectorAll(".ef-app *")) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > vw + 0.5 || r.left < -0.5) && !el.closest(".ef-tile, .ef-burst, .ef-embers, .ef-sr")) wide.push(`${el.tagName}.${el.className} ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    return {
      docScrollWidth: document.documentElement.scrollWidth,
      outletScrollWidth: outlet ? outlet.scrollWidth : 0,
      outletClientWidth: outlet ? outlet.clientWidth : 0,
      vw,
      small,
      wide: wide.slice(0, 5),
    };
  });

const contrastOfText = (page) =>
  page.evaluate(() => {
    const parse = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(",").map((x) => Number.parseFloat(x));
      return { r, g, b, a };
    };
    const lum = ({ r, g, b }) => {
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const bgOf = (el) => {
      let node = el;
      while (node) {
        const c = parse(getComputedStyle(node).backgroundColor);
        if (c && c.a > 0.9) return c;
        node = node.parentElement;
      }
      return { r: 30, g: 27, b: 26, a: 1 };
    };
    const bad = [];
    let count = 0;
    const walker = document.createTreeWalker(document.querySelector(".ef-app"), NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
      if (el.closest(".ef-sr")) continue;
      const fg = parse(getComputedStyle(el).color);
      const bg = bgOf(el);
      if (!fg) continue;
      const a = lum(fg), b = lum(bg);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      count += 1;
      if (ratio < 4.5) bad.push(`${n.textContent.trim().slice(0, 28)} ${ratio.toFixed(2)}`);
    }
    return { count, bad };
  });

const go = async (page, label) => {
  await page.waitForTimeout(350);
  return label;
};

for (const [name, width, height] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: width < 800 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && report.errors.push(m.text()));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["127.0.0.1", "localhost"].includes(u.hostname) && u.protocol.startsWith("http")) report.external.push(r.url());
  });
  await page.goto(BASE);
  await page.waitForSelector("nav.ef-menu");
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, "shots", `${name}-onboarding.png`) });
  await page.getByRole("button", { name: "Skip" }).click();
  const entry = { name, width, height, screens: {} };
  const visit = async (label, action) => {
    await action();
    await go(page, label);
    const m = await measure(page);
    const c = await contrastOfText(page);
    entry.screens[label] = { ...m, contrastChecked: c.count, lowContrast: c.bad };
    check(`${name} ${label}: no horizontal overflow`, m.docScrollWidth <= m.vw && m.outletScrollWidth <= m.outletClientWidth, JSON.stringify(m));
    check(`${name} ${label}: no element outside the viewport`, m.wide.length === 0, m.wide.join("; "));
    check(`${name} ${label}: 44px targets`, m.small.length === 0, m.small.join("; "));
    check(`${name} ${label}: text contrast >= 4.5`, c.bad.length === 0, c.bad.join("; "));
    await page.screenshot({ path: join(out, "shots", `${name}-${label}.png`) });
  };
  await visit("home", async () => {});
  for (const [label, text] of [["daily", "Daily forge"], ["book", "Collection book"], ["stats", "Statistics"], ["howto", "How to play"], ["settings", "Settings"], ["credits", "Credits"]]) {
    await visit(label, async () => {
      await page.getByRole("button", { name: text }).first().click();
    });
    await page.getByRole("button", { name: "Back" }).click();
    await page.waitForTimeout(250);
  }
  await visit("game", async () => {
    await page.getByRole("button", { name: /New game/ }).click();
    await page.waitForSelector("[data-board]");
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press(["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"][i % 4]);
      await page.waitForTimeout(30);
    }
  });
  const box = await page.locator("[data-board]").boundingBox();
  entry.board = box;
  check(`${name}: board is square and inside the viewport`, box && Math.abs(box.width - box.height) < 2 && box.x >= 0 && box.x + box.width <= width && box.y >= 0, JSON.stringify(box));
  check(`${name}: board is fully visible without scrolling`, box && box.y + box.height <= height, JSON.stringify(box));
  report.viewports.push(entry);
  await ctx.close();
}

// Gameplay, animation, resume and daily on a phone.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(String(e)));
  await page.goto(BASE);
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: /New game/ }).click();
  await page.waitForSelector("[data-board]");
  const stat = async (label) => Number(await page.locator(".ef-stat", { hasText: label }).locator(".ef-stat__value").innerText());
  const tilesText = async () => (await page.locator('.ef-tile[role="img"]:not([aria-hidden])').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")).sort())).join("|");

  // Swipe with the pointer (touch-like drag on the board).
  const b = await page.locator("[data-board]").boundingBox();
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const before = await tilesText();
  let moved = false;
  for (const [dx, dy] of [[-90, 0], [0, -90], [90, 0], [0, 90]]) {
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 3 });
    await page.mouse.move(cx + dx, cy + dy, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(80);
    if ((await stat("Moves")) > 0) { moved = true; break; }
  }
  check("a pointer swipe moves the tiles", moved && (await tilesText()) !== before);

  // Mid-animation frame: the tiles are transitioning (transform differs from final).
  for (let i = 0; i < 8; i++) { await page.keyboard.press(["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"][i % 4]); await page.waitForTimeout(25); }
  await page.screenshot({ path: join(out, "shots", "game-mid-animation.png") });
  const anim = await page.evaluate(() => {
    const t = [...document.querySelectorAll('.ef-tile[data-entrance="spawn"]')][0];
    return t ? getComputedStyle(t).animationName : "none";
  });
  check("spawn animation is active in normal motion", anim !== "none", anim);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, "shots", "game-390x844-playing.png") });

  // Play on until a merge burst shows, screenshot it.
  const dirs = ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press(dirs[i % 4]);
    await page.waitForTimeout(20);
    if (await page.locator(".ef-burst").count()) { await page.waitForTimeout(180); await page.screenshot({ path: join(out, "shots", "game-merge-burst.png") }); break; }
  }

  // Reload: the game resumes with the same board.
  const movesBefore = await stat("Moves");
  const scoreBefore = await stat("Score");
  const tilesBefore = await tilesText();
  await page.reload();
  await page.waitForSelector("nav.ef-menu");
  const cont = page.getByRole("button", { name: /Continue game/ });
  check("Continue game is offered after a reload", await cont.count() === 1);
  await cont.click();
  await page.waitForSelector("[data-board]");
  check("resume restores moves, score and board", (await stat("Moves")) === movesBefore && (await stat("Score")) === scoreBefore && (await tilesText()) === tilesBefore, `${movesBefore} ${scoreBefore}`);
  await page.screenshot({ path: join(out, "shots", "game-after-reload.png") });

  // Undo.
  await page.getByRole("button", { name: /Undo/ }).click();
  check("undo takes one move back", (await stat("Moves")) === movesBefore - 1);

  // Daily: one attempt.
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: /Daily forge/ }).click();
  await page.getByRole("button", { name: "Play today's board" }).click();
  await page.waitForSelector("[data-board]");
  for (let i = 0; i < 6; i++) { await page.keyboard.press(dirs[i % 4]); await page.waitForTimeout(25); }
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "End this game" }).click();
  await page.getByRole("button", { name: "End game" }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, "shots", "daily-result.png") });
  await page.getByRole("button", { name: "Home" }).click();
  await page.getByRole("button", { name: /Daily forge/ }).click();
  check("daily board cannot be started a second time", (await page.getByRole("button", { name: "Play today's board" }).count()) === 0);
  await page.screenshot({ path: join(out, "shots", "daily-done.png") });
  await ctx.close();
}

// Reduced motion: system preference switches every animation off.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: /New game/ }).click();
  await page.waitForSelector("[data-board]");
  for (let i = 0; i < 6; i++) { await page.keyboard.press(["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"][i % 4]); await page.waitForTimeout(30); }
  const styles = await page.evaluate(() => {
    const t = document.querySelector(".ef-tile");
    const s = getComputedStyle(t);
    return { animation: s.animationName, transition: s.transitionDuration, reduced: document.querySelector(".ef-app").dataset.reduced };
  });
  check("reduced motion (system): no animation or transition on tiles", styles.animation === "none" && /^0s(, 0s)*$/.test(styles.transition) && styles.reduced === "true", JSON.stringify(styles));
  await ctx.close();
}

// Reduced motion by the in-app switch, plus high contrast and colour-blind screenshots.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("switch", { name: "Reduce motion" }).click();
  await page.getByRole("switch", { name: "High contrast" }).click();
  await page.getByRole("switch", { name: "Colour-blind friendly tiles" }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, "shots", "settings-all-on.png") });
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: /New game/ }).click();
  await page.waitForSelector("[data-board]");
  for (let i = 0; i < 12; i++) { await page.keyboard.press(["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"][i % 4]); await page.waitForTimeout(30); }
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector(".ef-tile")).animationName);
  check("reduced motion (in-app switch): no animation", anim === "none", anim);
  await page.screenshot({ path: join(out, "shots", "game-contrast-colorblind.png") });
  const c = await contrastOfText(page);
  check("high contrast game screen text contrast >= 4.5", c.bad.length === 0, c.bad.join("; "));
  await ctx.close();
}

check("no requests left localhost", report.external.length === 0, report.external.join(", "));
check("no page errors", report.errors.length === 0, report.errors.join(" | "));
writeFileSync(join(out, "browser-check-report.json"), JSON.stringify(report, null, 2));
const failed = report.checks.filter((c) => !c.ok);
console.log(`${report.checks.length - failed.length}/${report.checks.length} checks passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
