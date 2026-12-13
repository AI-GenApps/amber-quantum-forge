import { chromium } from "/Users/ashutosh/Dev/W3DevMobile/aqf-wt/merge-tide-tiles/apps-games/tide-tiles/node_modules/@playwright/test/index.mjs";
const E = process.argv[2];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.route(/\/assets\/.*\.webp$/, (route) => route.abort());
await page.goto("http://127.0.0.1:4131/");
await page.waitForTimeout(600);
await page.getByRole("button", { name: /skip/i }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${E}/home-art-blocked.png` });
await page.getByRole("button", { name: /new game/i }).click();
await page.waitForTimeout(500);
for (const k of ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"]) { await page.keyboard.press(k); await page.waitForTimeout(260); }
await page.screenshot({ path: `${E}/board-art-blocked.png` });
console.log("tile imgs", await page.$$eval(".tt-tile img", (e) => e.length), "tile svgs", await page.$$eval(".tt-tile svg", (e) => e.length));
await browser.close();
