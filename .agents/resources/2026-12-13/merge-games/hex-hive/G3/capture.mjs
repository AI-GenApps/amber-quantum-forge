// Evidence capture for hex-hive G3 (art integrated). Run with the dev server up (bunx vite --port 4032) from apps-games/hex-hive:
//   node <this file> <output dir>
import { chromium } from "/Users/ashutosh/Dev/W3DevMobile/aqf-wt/merge-hex-hive/apps-games/hex-hive/node_modules/@playwright/test/index.mjs";

const out = process.argv[2];
const URL = "http://127.0.0.1:4032/";
const errors = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, hasTouch: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const failed = [];
page.on("requestfailed", (r) => failed.push(r.url()));
page.on("response", (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
await page.goto(URL);
await page.waitForSelector("[data-screen='onboarding']");
await page.screenshot({ path: `${out}/app-onboarding-430.png` });
await page.getByRole("button", { name: "Skip", exact: true }).first().click();
await page.waitForSelector("[data-screen='home']");
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/app-home-430.png` });
await page.locator("nav button", { hasText: "Daily hive" }).first().click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/app-daily-430.png` });
await page.getByRole("button", { name: "Back", exact: true }).click();
await page.locator("nav button", { hasText: "How to play" }).first().click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/app-howto-430.png` });
await page.getByRole("button", { name: "Back", exact: true }).click();
await page.getByRole("button", { name: "New game" }).click();
await page.waitForSelector("[data-screen='game']");
const keys = "edsaqw";
for (let i = 0; i < 90; i += 1) {
  await page.keyboard.press(keys[i % 6]);
  await page.waitForTimeout(25);
}
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/app-game-430.png` });
const imgs = await page.evaluate(() => [...document.querySelectorAll("image, img")].map((n) => (n.getAttribute("href") || n.getAttribute("src") || "").slice(-40)));
console.log(JSON.stringify({ errors, failed, artReferences: imgs.length }, null, 1));
await browser.close();
