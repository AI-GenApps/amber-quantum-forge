import { expect, test } from "@playwright/test";
import { driveBot, playToEnd, seedProfile, seedStorage, shot, summary, waitArena } from "./helpers";

test("first launch: onboarding, then level 1 is won through the real UI and progress survives a reload", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator("[data-screen='onboarding']")).toBeVisible();
  await shot(page, info, "onboarding");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Start level 1" }).click();
  await expect(page.locator("[data-screen='battle']")).toBeVisible();
  await waitArena(page);
  await expect(page.locator(".cc-coach")).toContainText("Drag anywhere");
  // A real pointer drag slides the horn.
  const frame = page.locator(".cc-arena");
  const box = await frame.boundingBox();
  if (!box) throw new Error("no arena");
  const before = (await summary(page))?.cannonX ?? 500;
  if (info.project.name.startsWith("phone")) {
    await page.touchscreen.tap(box.x + box.width * 0.15, box.y + box.height * 0.5);
  } else {
    await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.5);
  }
  await expect.poll(async () => (await summary(page))?.cannonX ?? 500).toBeLessThan(before - 60);
  await driveBot(page, "sweep");
  await page.waitForTimeout(2500);
  const mid = await summary(page);
  expect(mid?.glims ?? 0).toBeGreaterThan(5);
  await shot(page, info, "battle-mid");
  const end = await playToEnd(page);
  expect(end.status).toBe("won");
  expect(end.stars).toBeGreaterThanOrEqual(1);
  const sheet = page.getByTestId("result");
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("data-won", "true");
  await expect(page.getByTestId("rewards")).toContainText("+");
  await shot(page, info, "win-sheet");
  expect(errors).toEqual([]);

  // Reload: the cleared level and the coins are still there.
  await page.reload();
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.getByRole("button", { name: /^Play/ }).click();
  await expect(page.locator("[data-level='1']")).toHaveAttribute("data-state", "cleared");
  await expect(page.locator("[data-level='2']")).toHaveAttribute("data-state", "open");
  await expect(page.getByTestId("star-total")).not.toContainText("0 of");
});

test("campaign by menus, mid-fight, an upgrade bought with the coins", async ({ page }, info) => {
  await seedStorage(page, seedProfile({ onboarded: true }));
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await shot(page, info, "home");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator("[data-screen='map']")).toBeVisible();
  await expect(page.locator(".cc-node")).toHaveCount(60);
  await shot(page, info, "map");
  await page.locator("[data-level='1']").click();
  await expect(page.locator("[data-screen='loadout']")).toBeVisible();
  await shot(page, info, "loadout");
  await page.getByRole("button", { name: "Start" }).click();
  await waitArena(page);
  await driveBot(page, "sweep");
  const end = await playToEnd(page);
  expect(end.status).toBe("won");
  await expect(page.getByTestId("result")).toBeVisible();
  await page.getByRole("button", { name: "Map" }).click();
  await expect(page.locator("[data-screen='map']")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Upgrades" }).click();
  await expect(page.locator("[data-screen='shop']")).toBeVisible();
  const coins = Number.parseInt((await page.getByTestId("coins").innerText()).trim(), 10);
  expect(coins).toBeGreaterThanOrEqual(36);
  await expect(page.getByTestId("track-crowd-level")).toContainText("Level 0");
  await page.getByRole("button", { name: /Upgrade · 30 coins/ }).click();
  await expect(page.getByTestId("track-crowd-level")).toContainText("Level 1");
  const after = Number.parseInt((await page.getByTestId("coins").innerText()).trim(), 10);
  expect(after).toBe(coins - 30);
  await shot(page, info, "shop");
  await page.reload();
  await page.getByRole("button", { name: "Upgrades" }).click();
  await expect(page.getByTestId("track-crowd-level")).toContainText("Level 1");
});

test("a lost level offers a retry and the idle player loses level 20", async ({ page }) => {
  await seedStorage(page, seedProfile({ cleared: 19, onboarded: true }));
  await page.goto("/");
  await page.getByRole("button", { name: /^Play/ }).click();
  await page.locator("[data-level='20']").click();
  await page.getByRole("button", { name: "Start" }).click();
  await waitArena(page);
  await driveBot(page, "idle");
  const end = await playToEnd(page);
  expect(end.status).toBe("lost");
  await expect(page.getByTestId("result")).toHaveAttribute("data-won", "false");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});
