import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type {
  Browser,
  BrowserContext,
  BrowserContextOptions,
  Page,
  TestInfo,
} from "@playwright/test";
import { test as base, expect } from "@playwright/test";

export const API = "http://127.0.0.1:4135";
const EVIDENCE = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/merge-games/element-forge/G5",
);

/** The localStorage key of the fake-auth guest id (the same key names the same cloud profile). */
export const FAKE_UID_KEY = "arcade.element-forge.online.fake-uid";

export interface Player {
  readonly context: BrowserContext;
  readonly page: Page;
}

export interface LaunchOptions {
  /** A fixed guest id: two contexts with the same id are one cloud profile ("two devices"). */
  readonly uid?: string;
  /** Emulate the device setting, so slides finish at once (fast bots). Screenshots use false. */
  readonly reducedMotion?: boolean;
  /** Seeds Math.random so a new run gets the same board on every execution. */
  readonly seed?: number;
}

const SEEDED_RANDOM = `
  (() => {
    const seed = Number(window.__efSeed);
    let a = seed >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();
`;

let uidCounter = 0;
const opened: BrowserContext[] = [];

/**
 * `test` with one extra: every context made by `newPlayer` is closed when the test ends, also when
 * it failed. A page left open by a failed test would otherwise keep the keyboard focus of the next one.
 */
export const test = base.extend<{ closeContexts: undefined }>({
  closeContexts: [
    async ({ browser: _browser }, use) => {
      await use(undefined);
      for (const context of opened.splice(0)) await context.close().catch(() => undefined);
    },
    { auto: true },
  ],
});
export { expect };

/** A fresh browser profile with the project's viewport, optionally with a fixed guest and seed. */
export const newPlayer = async (
  browser: Browser,
  testInfo: TestInfo,
  options: LaunchOptions = {},
): Promise<Player> => {
  const context = await browser.newContext({
    // The project's viewport, scale factor and touch settings (a plain spread of `use` is wider than the context options).
    ...(testInfo.project.use as BrowserContextOptions),
    reducedMotion: options.reducedMotion ? "reduce" : "no-preference",
  });
  // Every player is its own cloud profile unless the test says two contexts share one.
  uidCounter += 1;
  const uid = options.uid ?? `e2e-anon-${Date.now().toString(36)}-${uidCounter}`;
  await context.addInitScript(
    ([key, value]) => {
      try {
        window.localStorage.setItem(key as string, value as string);
      } catch {
        // the page still plays without storage
      }
    },
    [FAKE_UID_KEY, uid],
  );
  if (options.seed !== undefined) {
    await context.addInitScript(`window.__efSeed = ${options.seed};${SEEDED_RANDOM}`);
  }
  opened.push(context);
  const page = await context.newPage();
  return { context, page };
};

/** A guest id that is unique to this test, project and run. */
export const uniqueUid = (testInfo: TestInfo, tag: string): string =>
  `e2e-${tag}-${testInfo.project.name.split("-")[0]}-${Date.now().toString(36)}`;

export const isPhone = (testInfo: TestInfo): boolean => testInfo.project.name.startsWith("phone");

/**
 * No screen may be wider than the window or scrolled sideways, and no visible text may be cut off
 * by its own box (an ellipsis that hides words, or text that spills out of a button or card).
 */
export const expectNoOverflow = async (page: Page): Promise<void> => {
  const report = await page.evaluate(() => {
    const outlet = document.querySelector(".ef-outlet");
    const scrolled = [...document.querySelectorAll("*")]
      .filter((element) => element.scrollLeft !== 0)
      .map((element) => `${element.tagName}.${element.className}=${element.scrollLeft}`);
    const clipped = [
      ...document.querySelectorAll<HTMLElement>("button, h1, h2, h3, dt, dd, .ef-stat__value"),
    ]
      .filter((element) => element.getClientRects().length > 0)
      .filter((element) => element.scrollWidth > element.clientWidth + 1)
      .map((element) => `${element.tagName}.${element.className}: ${element.textContent?.trim()}`);
    return {
      scrolled,
      clipped,
      outletWide: outlet === null ? 0 : outlet.scrollWidth - outlet.clientWidth,
      pageWide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(report).toEqual({ scrolled: [], clipped: [], outletWide: 0, pageWide: 0 });
};

/** Saves `<evidence>/<project>/<NN-name>.png` (the viewport, as the player sees it). */
export const shot = async (page: Page, testInfo: TestInfo, name: string): Promise<void> => {
  const dir = join(EVIDENCE, testInfo.project.name);
  mkdirSync(dir, { recursive: true });
  // Let sheets and screen transitions settle so the picture is the resting state.
  await page.waitForTimeout(500);
  await expectNoOverflow(page);
  await page.screenshot({ path: join(dir, `${name}.png`) });
};

export const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);

/** A value of the HUD in the game screen. */
export const hud = (page: Page, id: string) =>
  page.locator(`[data-stat="${id}"] .ef-stat__value`).first();

/** A row of the statistics screen. */
export const stat = (page: Page, id: string) => page.locator(`[data-stat="${id}"] dd`).first();

/** A home menu entry. */
export const entry = (page: Page, id: string) => page.locator(`[data-entry="${id}"]`);

/** Opens the app on a clean profile and walks past the first-run tour with Skip. */
export const openHome = async (page: Page): Promise<void> => {
  await page.goto("/");
  const tour = page.getByRole("dialog", { name: "Welcome to the forge" });
  await expect(tour).toBeVisible();
  await tour.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(tour).toHaveCount(0);
  await expect(screen(page, "home")).toBeVisible();
};

export const resetServer = async (): Promise<void> => {
  const response = await fetch(`${API}/dev/reset`, { method: "POST" });
  if (!response.ok) throw new Error(`dev reset failed: ${response.status}`);
};

export const serverHealth = async (): Promise<{ exchanges: number }> => {
  const response = await fetch(`${API}/dev/health`);
  return (await response.json()) as { exchanges: number };
};

/** Game menu to home. */
export const leaveGameToHome = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(screen(page, "home")).toBeVisible();
};

/** Home to a new classic run; resolves once the first two tiles are on the board. */
export const startClassic = async (page: Page): Promise<void> => {
  await entry(page, "new").click();
  await expect(screen(page, "game")).toBeVisible();
  await expect(page.locator("[data-tile]")).toHaveCount(2);
};

/** The app goes to the background and comes back: the page flushes saves and re-syncs. */
export const backgroundAndResume = async (page: Page): Promise<void> => {
  const setHidden = async (hidden: boolean): Promise<void> => {
    await page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => value });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  };
  await setHidden(true);
  await setHidden(false);
};

export const waitForApi = (page: Page, method: string, suffix: string) =>
  page.waitForResponse(
    (response) =>
      response.request().method() === method &&
      new URL(response.url()).pathname.endsWith(suffix) &&
      response.ok(),
  );

/** Settings, then the account sheet (only there when online play is configured). */
export const openAccountSheet = async (page: Page) => {
  await entry(page, "settings").click();
  await page.getByRole("button", { name: "Account and cloud save" }).click();
  const sheet = page.locator("[data-account-sheet]");
  await expect(sheet).toBeVisible();
  return sheet;
};
