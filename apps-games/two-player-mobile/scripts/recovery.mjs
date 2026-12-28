import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  const origin = "https://thumbfoolery.localhost";
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      errors.push(url.origin);
      return route.abort();
    }
    return route.fulfill({
      path: resolve("dist/" + (url.pathname === "/" ? "index.html" : url.pathname.slice(1))),
    });
  });
  await page.goto(origin);
  await page.getByRole("button", { name: "Skip" }).click();
  const id = (name) => page.getByTestId(name);
  const play = async (slug) => {
    await page.locator('[data-game="' + slug + '"] button.catalog__open').click();
    await id("start").click();
    await expect(id("match")).toHaveAttribute("data-phase", "playing", { timeout: 12000 });
  };
  await play("chess");
  await id("chs-key-p1-e2").dispatchEvent("click");
  await id("chs-key-p1-e4").dispatchEvent("click");
  await expect(id("chs-p1")).toHaveAttribute("data-plies", "2");
  await page.reload();
  await expect(id("chs-p1")).toHaveAttribute("data-plies", "2");
  await expect(id("overlay-p1")).toHaveAttribute("data-kind", "paused");
  await id("resume-p1").click();
  await expect(id("chs-p1")).toHaveAttribute("data-turn", "p2");
  await id("exit-tab").dispatchEvent("pointerdown");
  await id("dock").waitFor();
  await page.reload();
  await id("dock").waitFor();
  await play("pair-flip");
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  const keys = await page.evaluate(async () => {
    const get = (req) =>
      new Promise((yes, no) => {
        req.onsuccess = () => yes(req.result);
        req.onerror = () => no(req.error);
      });
    const db = await get(indexedDB.open("duo-matches"));
    return get(db.transaction("matches").objectStore("matches").getAllKeys());
  });
  expect(keys).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem("thumb.match"))).toBeNull();
  await page.reload();
  await id("dock").waitFor();
  expect(errors).toEqual([]);
  console.log(
    "Restored chess position paused, resumed, cleared on exit and excluded private Pair Flip saves",
  );
} finally {
  await browser.close();
}
