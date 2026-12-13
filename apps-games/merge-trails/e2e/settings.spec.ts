import { expect, test } from "@playwright/test";
import { freshUid, launch, openHome, resetServer, screen, shot } from "./helpers";

test.beforeEach(async () => {
  await resetServer();
});

const TOGGLES = [
  "Sound effects",
  "Haptics",
  "Reduce motion",
  "High contrast",
  "Colour-blind friendly tiles",
] as const;

test("settings persist across a reload and change the look of the game", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("settings") });
  const { page } = player;
  await openHome(player);
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(screen(page, "settings")).toBeVisible();

  // Defaults: sound and haptics on, the three display switches off.
  const states = async () =>
    Promise.all(
      TOGGLES.map(async (name) => page.getByRole("switch", { name }).getAttribute("aria-checked")),
    );
  expect(await states()).toEqual(["true", "true", "false", "false", "false"]);
  await shot(player, "settings", { fullPage: true });

  for (const name of TOGGLES) await page.getByRole("switch", { name }).click();
  expect(await states()).toEqual(["false", "false", "true", "true", "true"]);
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-contrast", "true");
  await expect(root).toHaveAttribute("data-reduced", "true");
  await shot(player, "settings-changed", { fullPage: true });

  // The board takes the high-contrast, colour-blind-safe palette.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Endless 4×4" }).click();
  await expect(page.locator(".mt-board")).toHaveAttribute("data-palette", /.+/);
  await page.keyboard.press("ArrowLeft");
  await shot(player, "game-high-contrast");

  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  expect(await states()).toEqual(["false", "false", "true", "true", "true"]);
  await expect(root).toHaveAttribute("data-contrast", "true");

  // Switch them back: that persists too.
  for (const name of TOGGLES) await page.getByRole("switch", { name }).click();
  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();
  expect(await states()).toEqual(["true", "true", "false", "false", "false"]);
  await player.context.close();
});

test("reset progress asks first and erases only when confirmed", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("reset") });
  const { page } = player;
  await openHome(player);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Reset progress" }).click();
  const dialog = page.getByRole("dialog", { name: "Reset all progress?" });
  await expect(dialog).toBeVisible();
  await shot(player, "settings-reset-confirm");
  await dialog.getByRole("button", { name: "Keep my progress" }).click();
  await expect(dialog).toBeHidden();
  await expect(screen(page, "settings")).toBeVisible();
  await page.getByRole("button", { name: "Reset progress" }).click();
  await page
    .getByRole("dialog", { name: "Reset all progress?" })
    .getByRole("button", { name: "Erase everything" })
    .click();
  await expect(screen(page, "home")).toBeVisible();
  await player.context.close();
});

test("how to play and credits are reachable from home, settings and the game menu", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("pages") });
  const { page } = player;
  await openHome(player);

  await page.getByRole("button", { name: "How to play" }).click();
  await expect(screen(page, "howto")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "How to play" })).toBeVisible();
  for (const title of [
    "Swipe to slide",
    "Ice melts beside a merge",
    "Stones never move",
    "Keys open locks",
    "Goals and stars",
    "Controls",
  ]) {
    await expect(page.getByText(title, { exact: true })).toBeVisible();
  }
  await shot(player, "howto", { fullPage: true });
  await page.getByRole("button", { name: "Back", exact: true }).click();

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Credits" }).click();
  await expect(screen(page, "credits")).toBeVisible();
  await expect(
    page.getByText("Original game design, level design, tile art and code"),
  ).toBeVisible();
  await shot(player, "credits", { fullPage: true });
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "How to play" }).click();
  await expect(screen(page, "howto")).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();

  // From inside a game: Menu, How to play, and Back returns to the same board.
  await page.getByRole("button", { name: "Endless 4×4" }).click();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: "Menu" }).first().click();
  await page
    .getByRole("dialog", { name: "Menu" })
    .getByRole("button", { name: "How to play" })
    .click();
  await expect(screen(page, "howto")).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(screen(page, "game")).toBeVisible();
  await player.context.close();
});
