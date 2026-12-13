import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Browser, BrowserContext, Page, TestInfo } from "@playwright/test";
import { expect } from "@playwright/test";
import { toSeed, utcDateOf } from "@web-games/arcade-contract";
import type { State } from "@web-games/hex-hive-core";
import { CELL_COUNT } from "@web-games/hex-hive-core";

export const API = "http://127.0.0.1:4132";
export const EVIDENCE = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/merge-games/hex-hive/G5",
);

/** The classic seed every test page draws (through a stubbed `crypto.getRandomValues`). */
export const CLASSIC_SEED = 20_261_213;
export const FAKE_UID_KEY = "arcade.hex-hive.online.fake-uid";

export interface Player {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly uid: string;
}

export const today = (): string => utcDateOf(Date.now());

/**
 * Fails when the page scrolls sideways or any visible text box sticks out of the viewport (clipped
 * text), so every screenshot in the evidence folder is also a layout check.
 */
export const expectNoOverflow = async (page: Page): Promise<void> => {
  const problems = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const found: string[] = [];
    if (document.documentElement.scrollWidth > width + 1) {
      found.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${width}`);
    }
    for (const element of document.querySelectorAll<HTMLElement>("body *")) {
      if (element.closest(".hh-sr") || element.closest("svg")) continue;
      const own = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
      );
      if (!own) continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (box.left < -1 || box.right > width + 1) {
        found.push(`text outside the viewport: "${(element.textContent ?? "").slice(0, 40)}"`);
      }
      if (
        element.scrollWidth > element.clientWidth + 1 &&
        getComputedStyle(element).overflowX !== "visible"
      ) {
        found.push(`clipped text: "${(element.textContent ?? "").slice(0, 40)}"`);
      }
    }
    return found;
  });
  expect(problems).toEqual([]);
};

/** A screenshot into the evidence folder of the project (`phone` or `desktop`). */
export const shot = async (page: Page, info: TestInfo, name: string): Promise<void> => {
  const dir = join(EVIDENCE, info.project.name);
  mkdirSync(dir, { recursive: true });
  // Let slides, pops and sheet transitions finish: the picture shows the settled screen.
  await page.waitForTimeout(700);
  await expectNoOverflow(page);
  await page.screenshot({ path: join(dir, `${name}.png`) });
};

/** Before the app starts: a fixed classic seed and (optionally) a fixed fake account. */
const prepare = async (context: BrowserContext, uid: string | null): Promise<void> => {
  await context.addInitScript(
    ({ seed, key, fake }) => {
      const original = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = ((array: ArrayBufferView) => {
        if (array instanceof Uint32Array && array.length === 1) {
          array[0] = seed;
          return array;
        }
        return original(array as Uint32Array);
      }) as typeof crypto.getRandomValues;
      if (fake !== null && localStorage.getItem(key) === null) localStorage.setItem(key, fake);
    },
    { seed: toSeed(CLASSIC_SEED), key: FAKE_UID_KEY, fake: uid },
  );
};

let counter = 0;
export const freshUid = (): string => {
  counter += 1;
  return `pw-${Date.now().toString(36)}-${counter}`;
};

/** A fresh browser profile (own storage) at the project's viewport, with its own fake account. */
export const newPlayer = async (
  browser: Browser,
  info: TestInfo,
  uid: string = freshUid(),
): Promise<Player> => {
  const { baseURL, viewport, deviceScaleFactor, isMobile, hasTouch } = info.project.use;
  const context = await browser.newContext({
    ...(baseURL ? { baseURL } : {}),
    ...(viewport ? { viewport } : {}),
    ...(deviceScaleFactor ? { deviceScaleFactor } : {}),
    ...(isMobile !== undefined ? { isMobile } : {}),
    ...(hasTouch !== undefined ? { hasTouch } : {}),
  });
  await prepare(context, uid);
  const page = await context.newPage();
  return { context, page, uid };
};

/** Fresh player past onboarding, on the home screen. */
export const startOnHome = async (
  browser: Browser,
  info: TestInfo,
  uid?: string,
): Promise<Player> => {
  const player = await newPlayer(browser, info, uid);
  await player.page.goto("/");
  await expect(player.page.locator('[data-screen="onboarding"]')).toBeVisible();
  await player.page.getByRole("button", { name: "Skip" }).click();
  await expect(player.page.locator('[data-screen="home"]')).toBeVisible();
  return player;
};

export const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);

export const openFromHome = async (page: Page, button: string, target: string): Promise<void> => {
  await page.getByRole("button", { name: button }).click();
  await expect(screen(page, target)).toBeVisible();
};

export const back = async (page: Page, to: string): Promise<void> => {
  await page.getByRole("button", { name: "Back" }).click();
  await expect(screen(page, to)).toBeVisible();
};

/**
 * Waits for the three start tiles and for the screen's key listener (attached just after the
 * first paint): a key sent in that frame would be lost, which no player can do.
 */
export const boardReady = async (page: Page): Promise<void> => {
  await expect(screen(page, "game")).toBeVisible();
  await expect(page.locator('[data-testid="board"] .hh-tile:not(.hh-ghost)').first()).toBeVisible();
  await page.getByTestId("board").focus();
  await page.waitForTimeout(150);
};

export const startClassic = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "New game" }).first().click();
  await boardReady(page);
};

/** tier by cell as the page draws it. */
export const boardOf = async (page: Page): Promise<number[]> => {
  const cells = new Array<number>(CELL_COUNT).fill(0);
  const tiles = await page
    .locator('[data-testid="board"] .hh-tile:not(.hh-ghost)')
    .evaluateAll((nodes) =>
      nodes.map((node) => [
        Number((node as HTMLElement).dataset.cell),
        Number((node as HTMLElement).dataset.tier),
      ]),
    );
  for (const [cell, tier] of tiles as [number, number][]) cells[cell as number] = tier as number;
  return cells;
};

export const statValue = async (page: Page, label: string): Promise<string> =>
  (
    (await page
      .locator(".hh-stat", { has: page.locator(".hh-stat-label", { hasText: label }) })
      .locator(".hh-stat-value")
      .textContent()) ?? ""
  ).trim();

/** Waits until the page shows exactly the board, score and move count of the model. */
export const expectBoard = async (page: Page, model: State): Promise<void> => {
  await expect
    .poll(async () => ({
      cells: await boardOf(page),
      score: await statValue(page, "Score"),
      moves: await statValue(page, "Moves"),
    }))
    .toEqual({
      cells: [...model.cells],
      score: model.score.toLocaleString("en-US"),
      moves: String(model.moves),
    });
};

export const resetServer = async (): Promise<void> => {
  const response = await fetch(`${API}/dev/reset`, { method: "POST" });
  expect(response.ok).toBe(true);
};

export const serverHealth = async (): Promise<{ exchanges: number; resets: number }> =>
  (await fetch(`${API}/dev/health`)).json() as Promise<{ exchanges: number; resets: number }>;

/** The cloud save of a fake account, read straight from the API as that account. */
export const cloudSaveOf = async (uid: string): Promise<{ save: unknown }> => {
  const exchange = await fetch(`${API}/api/auth/exchange`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken: `e2e.${uid}` }),
  });
  const { accessToken } = (await exchange.json()) as { accessToken: string };
  const response = await fetch(`${API}/api/games/arcade/hex-hive/save`, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  return (await response.json()) as { save: unknown };
};
