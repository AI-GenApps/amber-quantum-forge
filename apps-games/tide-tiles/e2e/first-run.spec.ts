import { expect, test } from "@playwright/test";
import { newPlayer, screen, shot, startClassic } from "./helpers";

test("first launch shows the three-step tour, once", async ({ browser }, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo);
  await page.goto("/");
  const tour = screen(page, "onboarding");
  await expect(tour).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tide Tiles");
  await expect(tour).toHaveAttribute("data-step", "swipe");
  await shot(page, testInfo, "00-onboarding-1-swipe");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(tour).toHaveAttribute("data-step", "merge");
  await shot(page, testInfo, "00-onboarding-2-merge");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(tour).toHaveAttribute("data-step", "tide");
  await expect(page.getByText("Every 8 swipes the sea rises a row")).toBeVisible();
  await shot(page, testInfo, "00-onboarding-3-tide");
  await page.getByRole("button", { name: "Let's play" }).click();
  await expect(screen(page, "home")).toBeVisible();

  // Done is remembered: the next launch goes straight to home.
  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await expect(screen(page, "onboarding")).toHaveCount(0);
  await context.close();
});

test("how to play and credits are reachable from home and settings", async ({
  browser,
}, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo);
  await page.goto("/");
  await page.getByRole("button", { name: "Skip", exact: true }).click();

  await page.getByRole("button", { name: "How to play" }).click();
  const howto = screen(page, "howto");
  await expect(howto).toBeVisible();
  await expect(howto.getByRole("heading", { name: "How to play", level: 1 })).toBeVisible();
  await expect(howto.getByRole("heading", { name: "The tide", level: 2 })).toBeVisible();
  await shot(page, testInfo, "09-how-to-top");
  await howto.getByRole("heading", { level: 2 }).last().scrollIntoViewIfNeeded();
  await shot(page, testInfo, "09-how-to-bottom");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(screen(page, "home")).toBeVisible();

  await page.getByRole("button", { name: "Credits" }).click();
  await expect(screen(page, "credits")).toBeVisible();
  await expect(page.getByText("Tide Tiles is an original game")).toBeVisible();
  await shot(page, testInfo, "10-credits");
  await page.getByRole("button", { name: "Back" }).click();

  // The same pages and the intro replay are linked from Settings.
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Replay the intro" }).click();
  await expect(screen(page, "onboarding")).toBeVisible();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(screen(page, "settings")).toBeVisible();

  // The game menu links to the how-to as well and returns to the same run.
  await page.getByRole("button", { name: "Back" }).click();
  await startClassic(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await shot(page, testInfo, "04d-game-menu");
  await page.getByRole("button", { name: "How to play" }).click();
  await expect(screen(page, "howto")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(screen(page, "game")).toBeVisible();
  await expect(page.locator("[data-tile]")).toHaveCount(2);
  await context.close();
});

test("settings persist across a reload", async ({ browser }, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo);
  await page.goto("/");
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const settings = screen(page, "settings");
  await expect(settings).toBeVisible();

  const toggle = (name: string) => settings.getByRole("switch", { name });
  const names = [
    "Sound effects",
    "Haptics",
    "Reduce motion",
    "High contrast",
    "Colour-blind friendly tiles",
    "Show numbers on tiles",
  ];
  const before = await Promise.all(names.map(async (n) => toggle(n).getAttribute("aria-checked")));
  await shot(page, testInfo, "08-settings-default");
  for (const name of names) await toggle(name).click();
  const flipped = before.map((value) => (value === "true" ? "false" : "true"));
  for (const [i, name] of names.entries()) {
    await expect(toggle(name)).toHaveAttribute("aria-checked", flipped[i] as string);
  }
  await shot(page, testInfo, "08-settings-changed");

  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();
  for (const [i, name] of names.entries()) {
    await expect(toggle(name)).toHaveAttribute("aria-checked", flipped[i] as string);
  }
  // The display options reach the board: numbers show on the tiles.
  await page.getByRole("button", { name: "Back" }).click();
  await startClassic(page);
  await expect(page.locator(".tt-tile-num").first()).toBeVisible();
  await context.close();
});
