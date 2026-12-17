import { expect, test } from "@playwright/test";
import { driveBot, playToEnd, seedProfile, seedStorage, shot, summary, waitArena } from "./helpers";

test("with every art file missing the arena still draws and level 1 is still winnable", async ({
  page,
}, info) => {
  // Block the atlases, their JSON and the backdrops: the code-drawn fallbacks must take over.
  await page.route(/\/files\/[^?]*\.(png|webp|jpg)$/, (route) => route.abort());
  await page.route(/atlas-[^?]*\.(png|webp)$/, (route) => route.abort());
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await seedStorage(page, seedProfile({ onboarded: true }));
  await page.goto("/?e2e");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.locator(".cc-node[data-state='open']").first().click();
  await page.getByRole("button", { name: "Start" }).click();
  await waitArena(page);
  await driveBot(page, "sweep");
  await page.waitForTimeout(2500);
  expect((await summary(page))?.glims ?? 0).toBeGreaterThan(3);
  await shot(page, info, "battle-fallback-art");
  const end = await playToEnd(page);
  expect(end.status).toBe("won");
  expect(errors).toEqual([]);
});

test("the battle pauses when the page loses focus (kit lifecycle)", async ({ page }) => {
  await seedStorage(page, seedProfile({ onboarded: true }));
  await page.goto("/?e2e");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.locator(".cc-node[data-state='open']").first().click();
  await page.getByRole("button", { name: "Start" }).click();
  await waitArena(page);
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Leave level" })).toBeVisible();
  const frozen = (await summary(page))?.tick ?? 0;
  await page.waitForTimeout(700);
  expect((await summary(page))?.tick).toBe(frozen);
  await page.getByRole("button", { name: /Resume/ }).click();
  await expect.poll(async () => (await summary(page))?.tick ?? 0).toBeGreaterThan(frozen);
});

test("keyboard: the arrow keys move the horn", async ({ page }) => {
  await seedStorage(page, seedProfile({ onboarded: true }));
  await page.goto("/?e2e");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.locator(".cc-node[data-state='open']").first().click();
  await page.getByRole("button", { name: "Start" }).click();
  await waitArena(page);
  const start = (await summary(page))?.cannonX ?? Number.NaN;
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(700);
  await page.keyboard.up("ArrowLeft");
  expect((await summary(page))?.cannonX ?? Number.NaN).toBeLessThan(start - 40);
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(1200);
  await page.keyboard.up("ArrowRight");
  expect((await summary(page))?.cannonX ?? Number.NaN).toBeGreaterThan(start - 40);
});
