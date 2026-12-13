import { entry, expect, newPlayer, screen, shot, startClassic, test } from "./helpers";

test("first launch shows the three-step tour, once", async ({ browser }, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo);
  await page.goto("/");
  const tour = page.getByRole("dialog", { name: "Welcome to the forge" });
  await expect(tour).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Element Forge");
  await expect(tour).toContainText("Step 1 of 3");
  await expect(tour).toContainText("Swipe to slide");
  await shot(page, testInfo, "00-onboarding-1-swipe");
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour).toContainText("Equal materials merge");
  await shot(page, testInfo, "00-onboarding-2-merge");
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour).toContainText("Watch for the catalyst");
  await expect(tour).toContainText("Every 25 moves a catalyst appears");
  await shot(page, testInfo, "00-onboarding-3-catalyst");
  await tour.getByRole("button", { name: "Start forging" }).click();
  await expect(screen(page, "home")).toBeVisible();
  await expect(tour).toHaveCount(0);

  // Done is remembered: the next launch goes straight to home.
  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await context.close();
});

test("how to play, credits and the book are reachable from home and the game menu", async ({
  browser,
}, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo);
  await page.goto("/");
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await shot(page, testInfo, "02-home");

  await entry(page, "howto").click();
  const howto = screen(page, "howto");
  await expect(howto).toBeVisible();
  await expect(howto.getByRole("heading", { name: "How to play", level: 1 })).toBeVisible();
  await expect(howto.getByRole("heading", { name: "The catalyst", level: 2 })).toBeVisible();
  // All twelve materials of the chain are drawn in the guide.
  await expect(howto.locator(".ef-chain li")).toHaveCount(12);
  await shot(page, testInfo, "09-how-to-top");
  await howto.getByRole("heading", { level: 2 }).last().scrollIntoViewIfNeeded();
  await shot(page, testInfo, "09-how-to-bottom");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(screen(page, "home")).toBeVisible();

  await entry(page, "credits").click();
  await expect(screen(page, "credits")).toBeVisible();
  await expect(page.getByText("Element Forge is an original game")).toBeVisible();
  await shot(page, testInfo, "10-credits");
  await page.getByRole("button", { name: "Back" }).click();

  // The same pages are linked from Settings.
  await entry(page, "settings").click();
  await page.getByRole("button", { name: "How to play" }).click();
  await expect(screen(page, "howto")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Credits" }).click();
  await expect(screen(page, "credits")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Back" }).click();

  // The game menu links to the how-to as well and returns to the same run.
  await startClassic(page);
  await page.getByRole("button", { name: "Open menu" }).click();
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
  await entry(page, "settings").click();
  const settings = screen(page, "settings");
  await expect(settings).toBeVisible();

  const toggle = (name: string) => settings.getByRole("switch", { name });
  const names = [
    "Sound effects",
    "Vibration",
    "Reduce motion",
    "High contrast",
    "Colour-blind friendly tiles",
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
  await entry(page, "settings").click();
  for (const [i, name] of names.entries()) {
    await expect(toggle(name)).toHaveAttribute("aria-checked", flipped[i] as string);
  }
  // The display options reach the app and the board: names show on every tile.
  await expect(page.locator(".ef-app")).toHaveAttribute("data-colorblind", "true");
  await expect(page.locator(".ef-app")).toHaveAttribute("data-contrast", "true");
  await page.getByRole("button", { name: "Back" }).click();
  await startClassic(page);
  await expect(page.locator(".ef-tile__name").first()).toBeVisible();
  await shot(page, testInfo, "08-settings-board-names");
  await context.close();
});
