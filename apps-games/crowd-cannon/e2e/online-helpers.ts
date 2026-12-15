import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Browser, BrowserContext, Page, TestInfo } from "@playwright/test";
import { expect } from "@playwright/test";
import { driveBot, playToEnd, seedProfile, viewportName, waitArena } from "./helpers";

export const ONLINE_URL = "http://127.0.0.1:4037";
export const API = "http://127.0.0.1:4136";

/** Screenshots of the online milestone are committed next to the other evidence. */
export const EVIDENCE = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-16/crowd-cannon/M5",
);

export interface Player {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly info: TestInfo;
}

/** One uid per call, so tests never meet each other's data on the shared in-memory server. */
export const freshUid = (label: string): string =>
  `e2e-${label}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export interface LaunchOptions {
  /** The fake sign-in name: the same uid in a second context is the same player on another device. */
  readonly uid: string;
  /** Seeds a profile with this many levels cleared (default none: an empty second device). */
  readonly cleared?: number;
  /** Starts with the backend unreachable (the page still loads from the dev server). */
  readonly blockApi?: boolean;
}

/** A fresh browser profile (its own storage) that signs in as `options.uid` against the dev backend. */
export const launch = async (
  browser: Browser,
  info: TestInfo,
  options: LaunchOptions,
): Promise<Player> => {
  const use = info.project.use;
  const context = await browser.newContext({
    baseURL: ONLINE_URL,
    ...(use.viewport ? { viewport: use.viewport } : {}),
    isMobile: use.isMobile ?? false,
    hasTouch: use.hasTouch ?? false,
    deviceScaleFactor: use.deviceScaleFactor ?? 1,
  });
  const profile =
    options.cleared === undefined
      ? null
      : seedProfile({ cleared: options.cleared, onboarded: true });
  await context.addInitScript(
    ({ uid, seeded }) => {
      try {
        if (!localStorage.getItem("arcade.crowd-cannon.online.fake-uid")) {
          localStorage.setItem("arcade.crowd-cannon.online.fake-uid", uid);
        }
        if (seeded !== null && localStorage.getItem("crowd-cannon.profile") === null) {
          localStorage.setItem("crowd-cannon.profile", seeded);
        }
      } catch {
        // Storage can be blocked; the app then simply starts fresh.
      }
    },
    { uid: options.uid, seeded: profile },
  );
  if (options.blockApi === true) {
    await context.route(`${API}/**`, (route) => route.abort("connectionrefused"));
  }
  return { context, page: await context.newPage(), info };
};

export const shot = async (player: Pick<Player, "page" | "info">, name: string): Promise<void> => {
  const dir = join(EVIDENCE, viewportName(player.info));
  mkdirSync(dir, { recursive: true });
  // Let transitions settle so the picture shows a resting screen.
  await player.page.waitForTimeout(500);
  await player.page.screenshot({ path: join(dir, `${name}.png`) });
};

export const resetServer = async (): Promise<void> => {
  const response = await fetch(`${API}/dev/reset`, { method: "POST" });
  expect(response.ok).toBe(true);
};

export const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);

export const openHome = async ({ page }: Player): Promise<void> => {
  await page.goto("/");
  await expect(screen(page, "home")).toBeVisible();
};

/** Starts the scored daily from the Daily screen, lets the scripted player win it and returns its score. */
export const playScoredDaily = async ({ page }: Player): Promise<number> => {
  await page.getByRole("button", { name: /^Daily/ }).click();
  await page.getByRole("button", { name: /^Play for score/ }).click();
  await waitArena(page);
  await driveBot(page, "sweep");
  const end = await playToEnd(page);
  expect(end.status).toBe("won");
  const sheet = page.getByTestId("result");
  await expect(sheet).toBeVisible();
  const score = Number.parseInt((await page.getByTestId("score").innerText()).trim(), 10);
  expect(score).toBeGreaterThan(0);
  return score;
};

/** Waits until the app fetched the arena's lazy chunks, so the network can be switched off safely. */
export const waitWarmed = async (page: Page): Promise<void> => {
  await page.waitForFunction(
    () => (window as unknown as { __cc?: { warmed: boolean } }).__cc?.warmed === true,
    undefined,
    { timeout: 30_000 },
  );
};
