import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { check, measure } from "./measure";
import type { Finding, Page, Viewport } from "./types";

const settle = (page: Page): Promise<void> => page.waitForTimeout(450);

const press = async (page: Page, text: string, exact = false): Promise<void> => {
  await page.getByRole("button", { name: text, exact }).first().click();
  await settle(page);
};

const navigate = async (page: Page, route: string): Promise<void> => {
  await page.locator(`.ch-app-nav [data-route="${route}"]`).click();
  await settle(page);
};

export interface TourOptions {
  readonly baseUrl: string;
  readonly shotDir: string | null;
  readonly deep: boolean;
}

/** Visits the screens at one viewport, measuring each (and screenshotting when asked). */
export const tour = async (
  page: Page,
  viewport: Viewport,
  options: TourOptions,
): Promise<Finding[]> => {
  const findings: Finding[] = [];
  const tag = `${viewport.width}`;
  if (options.shotDir !== null) mkdirSync(options.shotDir, { recursive: true });
  const visit = async (screen: string, shot: string | null): Promise<void> => {
    findings.push(...check(viewport, screen, await measure(page)));
    if (options.shotDir !== null && shot !== null) {
      await page.screenshot({ path: join(options.shotDir, `${shot}-${tag}.png`) });
    }
  };
  const home = async (): Promise<void> => {
    await page.goto(`${options.baseUrl}/?qa=reset:1,onboarded:1,design:classic`);
    await page.waitForTimeout(1400);
  };

  await home();
  await visit("home", "home");
  await press(page, "Play the computer");
  await visit("setup", "setup");
  await press(page, "Start game");
  await page.waitForTimeout(500);
  await visit("game", "game");
  // A long game (the list must scroll inside its box, keeping the toolbar and players on screen).
  await page.goto(`${options.baseUrl}/?qa=reset:1,onboarded:1,design:classic,plies:120`);
  await page.waitForTimeout(1400);
  await press(page, "Continue game");
  await page.waitForTimeout(500);
  await visit("game-long", "game-long");
  if (!options.deep) return findings;

  await home();
  await press(page, "Pass and play");
  await press(page, "Start game");
  await visit("pass", "pass");
  for (const route of ["settings", "stats", "history", "howto"] as const) {
    await home();
    await navigate(page, route);
    await visit(route, route);
  }
  await home();
  await navigate(page, "settings");
  await press(page, "About", true);
  await visit("about", "about");
  await home();
  await press(page, "Puzzles", true);
  await visit("chapters", "chapters");
  await home();
  await page.locator(".ch-daily-btn").first().click();
  await settle(page);
  await visit("daily", "daily");
  return findings;
};
