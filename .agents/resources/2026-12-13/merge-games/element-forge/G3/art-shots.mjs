// Real-browser screenshots of the board with the generated tile art. Needs the dev server on 4035:
//   (cd apps-games/element-forge && bunx vite --port 4035) then: node art-shots.mjs [outDir]
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, "../../../../../../apps-games/element-forge/package.json"));
const { chromium } = require("@playwright/test");
const out = join(process.argv[2] ?? here, "shots");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const failed = [];
page.on("requestfailed", (r) => failed.push(r.url()));
await page.goto("http://127.0.0.1:4035/");
await page.getByRole("button", { name: "Skip" }).click();
await page.screenshot({ path: join(out, "home.png") });
await page.getByRole("button", { name: /New game/ }).click();
for (let i = 0; i < 40; i++) {
  await page.keyboard.press(["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"][i % 4]);
  await page.waitForTimeout(40);
}
await page.waitForTimeout(500);
const imgs = await page.evaluate(() => [...document.querySelectorAll(".ef-tile img")].map((i) => [i.naturalWidth, i.complete]));
console.log("tile images", JSON.stringify(imgs), "failed", failed.length);
await page.screenshot({ path: join(out, "board.png") });
await page.getByRole("button", { name: "Back" }).click().catch(() => {});
await browser.close();
