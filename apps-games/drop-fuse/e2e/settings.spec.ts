import type { Page } from "@playwright/test";
import {
  back,
  expect,
  freshUid,
  goHomeTool,
  launch,
  openHome,
  screen,
  shot,
  startClassic,
  test,
} from "./helpers";

const toggle = (page: Page, name: string) => page.getByRole("switch", { name });
const root = (page: Page) => page.evaluate(() => ({ ...document.documentElement.dataset }));

test("settings persist across a reload and change the look", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("settings") });
  const { page } = player;
  await openHome(player);
  await goHomeTool(page, "Settings");
  await expect(screen(page, "settings")).toBeVisible();
  await expect(toggle(page, "Sound effects")).toBeChecked();
  const palette = (await root(page)).palette;
  await shot(player, "22-settings");

  await toggle(page, "Sound effects").click();
  await toggle(page, "Vibration").click();
  await toggle(page, "Reduce motion").click();
  await toggle(page, "Colour-blind friendly tiles").click();
  await expect(toggle(page, "Sound effects")).not.toBeChecked();
  await expect.poll(async () => (await root(page)).reducedMotion).toBe("true");
  await expect.poll(async () => (await root(page)).palette).not.toBe(palette);
  const changed = (await root(page)).palette;
  await shot(player, "23-settings-changed");

  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await goHomeTool(page, "Settings");
  await expect(toggle(page, "Sound effects")).not.toBeChecked();
  await expect(toggle(page, "Vibration")).not.toBeChecked();
  await expect(toggle(page, "Reduce motion")).toBeChecked();
  await expect(toggle(page, "Colour-blind friendly tiles")).toBeChecked();
  expect((await root(page)).palette).toBe(changed);
  expect((await root(page)).reducedMotion).toBe("true");

  // High contrast has its own palette, and the game screen uses whatever is chosen.
  await toggle(page, "High contrast").click();
  await expect.poll(async () => (await root(page)).palette).not.toBe(changed);
  await back(page);
  await startClassic(player);
  await expect(page.locator(".df-column")).toHaveCount(5);
  await shot(player, "24-game-high-contrast");
});

test("reset progress asks first and leaves settings alone", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("reset"), reducedMotion: true });
  const { page } = player;
  await openHome(player);
  await goHomeTool(page, "Settings");
  await toggle(page, "Sound effects").click();
  await page.getByRole("button", { name: "Reset progress" }).click();
  const confirm = page.getByRole("dialog", { name: "Reset progress" });
  await expect(confirm).toBeVisible();
  await shot(player, "25-settings-reset-confirm");
  await confirm.getByRole("button", { name: "Yes" }).click();
  await expect(page.getByText("Progress reset")).toBeVisible();
  await expect(toggle(page, "Sound effects")).not.toBeChecked();
});
