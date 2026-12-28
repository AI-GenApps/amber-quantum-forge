import type { Page } from "@playwright/test";

export type PlayMode = "friend" | "bot";

export interface StartOptions {
  mode?: PlayMode;
  /** Bot level 1 to 3, only for `mode: "bot"`. */
  level?: 1 | 2 | 3;
}

/**
 * The catalog lists a game by its slug. A full id such as `33-tic-tac-toe` is accepted too: the
 * number before the first dash is dropped.
 */
export const slugOf = (gameId: string): string => gameId.replace(/^\d+-/, "");

/** Home, then the pre-game card of one game. Works for catalog games and the developer sandbox. */
export const openGame = async (page: Page, gameId: string): Promise<void> => {
  await page.goto("/");
  // The list renders after the first paint on a cold start, so wait for it before looking.
  await page.locator("[data-game]").first().waitFor({ timeout: 15_000 });
  const entry = page.locator(`[data-game='${slugOf(gameId)}'] button.catalog__open`);
  if ((await entry.count()) === 0) throw new Error(`no game "${gameId}" on the home screen`);
  await entry.click();
  await page.getByTestId("pregame-title").waitFor();
};

/** Chooses the mode and level on the pre-game card and starts the match. */
export const startGame = async (page: Page, options: StartOptions = {}): Promise<void> => {
  const mode = options.mode ?? "friend";
  await page.getByTestId(mode === "bot" ? "mode-bot" : "mode-friend").click();
  if (mode === "bot" && options.level) await page.getByTestId(`level-${options.level}`).click();
  await page.getByTestId("start").click();
  await page.getByTestId("match").waitFor();
};

/** Opens a game and starts it in one call: vs Friend by default, vs Bot with a level on request. */
export const openAndStart = async (
  page: Page,
  gameId: string,
  options: StartOptions = {},
): Promise<void> => {
  await openGame(page, gameId);
  await startGame(page, options);
};

/** Waits for the countdown to finish and the round to be live. */
export const waitForPlaying = async (page: Page, timeoutMs = 15_000): Promise<void> => {
  await page.locator("[data-testid='match'][data-phase='playing']").waitFor({ timeout: timeoutMs });
};
