import { expect, test } from "@playwright/test";
import { Bot, keyInput, playMoves } from "./bot";
import {
  back,
  boardOf,
  boardReady,
  CLASSIC_SEED,
  expectBoard,
  openFromHome,
  screen,
  shot,
  startClassic,
  startOnHome,
} from "./helpers";

/** The luminance ramp of theme/palette.ts (kept literal so the suite does not import app code). */
const SAFE_FILLS = [
  "#FDE725",
  "#B5DE2B",
  "#6DCD59",
  "#35B779",
  "#1F9E89",
  "#287583",
  "#31688E",
  "#3E4A89",
  "#482878",
  "#440154",
  "#E69F00",
  "#CC79A7",
  "#E06A0A",
  "#FFFFFF",
];

test("the game stays fully playable with the network off", async ({ browser }, info) => {
  const player = await startOnHome(browser, info);
  const { page, context } = player;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await context.setOffline(true);
  // Classic play offline.
  await startClassic(page);
  const bot = new Bot(CLASSIC_SEED, "cycle");
  await playMoves(page, bot, keyInput(page), 45);
  await expectBoard(page, bot.state);
  await shot(page, info, "50-offline-classic");
  await page.getByRole("button", { name: "Game menu" }).click();
  await page.getByRole("button", { name: "Save and go home" }).click();

  // The daily board, offline: it starts, and the leaderboard says it needs a connection.
  await openFromHome(page, "Daily hive", "daily");
  await expect(
    page.locator('[data-leaderboard-state="offline"], [data-leaderboard-state="error"]'),
  ).toBeVisible();
  await shot(page, info, "51-offline-daily");
  await page.getByRole("button", { name: "Play today's board" }).click();
  await boardReady(page);
  await page.keyboard.press("e");
  await page.keyboard.press("q");
  await expect.poll(async () => (await boardOf(page)).filter(Boolean).length).toBeGreaterThan(0);

  // Back online, the app carries on and the badge settles.
  await context.setOffline(false);
  expect(errors).toEqual([]);
  await context.close();
});

test("settings persist across a reload and change the game", async ({ browser }, info) => {
  const { page, context } = await startOnHome(browser, info);
  await openFromHome(page, "Settings", "settings");
  const toggle = (name: string) => page.getByRole("switch", { name });
  for (const name of [
    "Sound effects",
    "Reduce motion",
    "High contrast",
    "On-screen direction buttons",
  ]) {
    await toggle(name).click();
  }
  await expect(toggle("Sound effects")).toHaveAttribute("aria-checked", "false");
  // High contrast: every switch keeps a knob that differs from its track, on or off.
  const knobs = await page.locator(".wg-toggle").evaluateAll((nodes) =>
    nodes.map((node) => {
      const track = getComputedStyle(node.querySelector(".wg-toggle__track") as Element);
      const thumb = getComputedStyle(node.querySelector(".wg-toggle__thumb") as Element);
      return { track: track.backgroundColor, thumb: thumb.backgroundColor };
    }),
  );
  expect(knobs.length).toBeGreaterThan(3);
  for (const knob of knobs) expect(knob.thumb).not.toBe(knob.track);
  await shot(page, info, "60-settings");

  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await openFromHome(page, "Settings", "settings");
  await expect(toggle("Sound effects")).toHaveAttribute("aria-checked", "false");
  await expect(toggle("Reduce motion")).toHaveAttribute("aria-checked", "true");
  await expect(toggle("High contrast")).toHaveAttribute("aria-checked", "true");
  await expect(toggle("On-screen direction buttons")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  await back(page, "home");

  // The six on-screen buttons play the game: a tap on each one moves the model's way.
  await startClassic(page);
  const pad = page.getByRole("group", { name: "Slide directions" });
  await expect(pad.getByRole("button")).toHaveCount(6);
  const bot = new Bot(CLASSIC_SEED);
  const names = ["north-east", "south-east", "south", "south-west", "north-west", "north"];
  for (let step = 0; step < 14; step += 1) {
    const direction = bot.next();
    bot.step(direction);
    await pad.getByRole("button", { name: new RegExp(`^Slide ${names[direction]} `) }).click();
    await expectBoard(page, bot.state);
  }
  // High contrast uses the safe ramp: tiles are drawn polygons, not the honey-gold art.
  await expect(page.locator(".hh-tile image")).toHaveCount(0);
  await expect(page.locator(".hh-tile polygon").first()).toBeVisible();
  await shot(page, info, "61-game-direction-pad-high-contrast");

  // Turn the contrast back off: the stored setting follows.
  await page.getByRole("button", { name: "Game menu" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await toggle("Colour-blind friendly tiles").click();
  await shot(page, info, "62-settings-colour-blind");
  await toggle("High contrast").click();
  await page.reload();
  await page.getByRole("button", { name: /^Continue/ }).click();
  await expectBoard(page, bot.state);
  await expect(page.locator("html")).toHaveAttribute("data-palette", "safe");
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "normal");
  // Colour-blind on: the board shows the luminance ramp, not the art images.
  await expect(page.locator(".hh-tile image")).toHaveCount(0);
  const fills = await page
    .locator(".hh-tile:not(.hh-ghost) svg > polygon:first-of-type")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("fill")));
  expect(fills.length).toBeGreaterThan(0);
  expect(fills.every((fill) => fill !== null && SAFE_FILLS.includes(fill))).toBe(true);
  await shot(page, info, "63-game-colour-blind");
  await context.close();
});

test("how to play, stats and credits are reachable from home, the game and settings", async ({
  browser,
}, info) => {
  const { page, context } = await startOnHome(browser, info);
  await openFromHome(page, "How to play", "howto");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How to play");
  await expect(page.getByRole("heading", { name: "Six directions" })).toBeVisible();
  await expect(page.locator(".hh-ladder li")).toHaveCount(14);
  await shot(page, info, "70-howto");
  await page.locator(".hh-ladder").scrollIntoViewIfNeeded();
  await shot(page, info, "71-howto-ladder");
  await back(page, "home");

  await openFromHome(page, "Credits", "credits");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Credits");
  await shot(page, info, "72-credits");
  await back(page, "home");

  await openFromHome(page, "Stats", "stats");
  await expect(page.getByTestId("stats")).toContainText("None yet");
  await shot(page, info, "73-stats-empty");
  await back(page, "home");

  // From inside a game: the menu leads to how to play and back to the same board.
  await startClassic(page);
  const bot = new Bot(CLASSIC_SEED);
  await playMoves(page, bot, keyInput(page), 5);
  await page.getByRole("button", { name: "Game menu" }).click();
  await shot(page, info, "74-game-menu");
  await page.getByRole("button", { name: "How to play" }).click();
  await expect(screen(page, "howto")).toBeVisible();
  await back(page, "game");
  await expectBoard(page, bot.state);

  // From settings.
  await page.getByRole("button", { name: "Game menu" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(screen(page, "settings")).toBeVisible();
  await page.getByRole("button", { name: "Credits" }).click();
  await expect(screen(page, "credits")).toBeVisible();
  await context.close();
});

test("a new game over one in progress asks first; reset progress erases everything", async ({
  browser,
}, info) => {
  const { page, context } = await startOnHome(browser, info);
  await startClassic(page);
  const bot = new Bot(CLASSIC_SEED);
  await playMoves(page, bot, keyInput(page), 12);
  await page.getByRole("button", { name: "Game menu" }).click();
  await page.getByRole("button", { name: "Save and go home" }).click();
  await expect(page.getByRole("button", { name: /^Continue/ })).toBeVisible();
  await shot(page, info, "80-home-with-game");

  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.getByRole("dialog", { name: "Start a new game?" })).toBeVisible();
  await shot(page, info, "81-new-game-confirm");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: /^Continue/ })).toBeVisible();

  await openFromHome(page, "Settings", "settings");
  await page.getByRole("button", { name: "Reset progress" }).click();
  await shot(page, info, "82-reset-confirm");
  await page.getByRole("dialog").getByRole("button", { name: "Reset" }).click();
  await back(page, "home");
  await expect(page.getByRole("button", { name: /^Continue/ })).toHaveCount(0);
  await context.close();
});
