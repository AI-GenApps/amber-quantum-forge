import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import { expect } from "@playwright/test";
import { emptySave, type Save } from "@web-games/crowd-cannon-core";

/** Screenshots and logs of this milestone are committed next to the other evidence. */
export const EVIDENCE = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-16/crowd-cannon/M3",
);

export const viewportName = (info: TestInfo): "390" | "1280" =>
  info.project.name.startsWith("phone") ? "390" : "1280";

export const shot = async (page: Page, info: TestInfo, name: string): Promise<void> => {
  mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: join(EVIDENCE, `${name}-${viewportName(info)}.png`) });
};

export interface Seed {
  readonly progress?: Partial<Save>;
  readonly onboarded?: boolean;
}

/** A profile with the first `cleared` levels cleared, as the save envelope the app stores. */
export const seedProfile = (seed: Seed & { cleared?: number }): string => {
  const base = emptySave();
  const stars = base.stars.map((_, i) => (i < (seed.cleared ?? 0) ? 3 : 0));
  const progress: Save = { ...base, stars, ...seed.progress };
  const prefs = { highContrast: false, leftHanded: false, onboarded: seed.onboarded ?? true };
  return JSON.stringify({ v: 1, data: { progress, prefs, daily: null } });
};

/** Writes a profile into localStorage before the app starts (only when none is stored yet). */
export const seedStorage = async (page: Page, value: string): Promise<void> => {
  await page.addInitScript((payload) => {
    if (localStorage.getItem("crowd-cannon.profile") === null) {
      localStorage.setItem("crowd-cannon.profile", payload);
    }
  }, value);
};

export interface BattleSummary {
  tick: number;
  status: "playing" | "won" | "lost";
  towerHp: number;
  towerMax: number;
  integrity: number;
  charge: number;
  glims: number;
  enemies: number;
  cannonX: number;
  stars: number;
  level: number;
}

export const summary = (page: Page): Promise<BattleSummary | null> =>
  page.evaluate(() =>
    (window as unknown as { __cc: { battle(): BattleSummary | null } }).__cc.battle(),
  );

/** Hands the battle to the scripted sweeping player (the same input path as a real player). */
export const driveBot = (page: Page, kind: "sweep" | "idle" | "human" = "sweep"): Promise<void> =>
  page.evaluate(
    (k) => (window as unknown as { __cc: { bot(kind: string): void } }).__cc.bot(k),
    kind,
  );

/** Fast-forwards the running battle until it ends (or `limit` ticks), in slices. */
export const playToEnd = async (page: Page, limit = 11_000): Promise<BattleSummary> => {
  for (let ran = 0; ran < limit; ran += 600) {
    await page.evaluate(() =>
      (window as unknown as { __cc: { advance(n: number): void } }).__cc.advance(600),
    );
    const state = await summary(page);
    if (state && state.status !== "playing") return state;
  }
  throw new Error("the battle did not end");
};

/** Waits for the arena and for the battle to be live (the hook only sees a battle once it runs). */
export const waitArena = async (page: Page): Promise<void> => {
  await expect(page.locator("[data-arena='ready']")).toBeVisible();
  await expect.poll(async () => (await summary(page))?.tick ?? -1).toBeGreaterThan(0);
};

export const noHorizontalScroll = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const root = document.documentElement;
    const screen = document.querySelector<HTMLElement>("[data-screen]");
    return Math.max(
      root.scrollWidth - root.clientWidth,
      (screen?.scrollWidth ?? 0) - (screen?.clientWidth ?? 0),
    );
  });
