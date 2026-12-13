import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import {
  canAutoComplete,
  dailyDeal,
  dateFromUtcMs,
  encodeMoves,
  formatDate,
  optionsKey,
  playMove,
  type Session,
  startSession,
  type VariantId,
} from "@web-games/solitaire-core";
import { certifiedSolution } from "@web-games/solitaire-core/certified";

export const API = "http://127.0.0.1:4102";

export const EVIDENCE = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/solitaire/M5",
);

export const evidence = (name: string): string => {
  mkdirSync(EVIDENCE, { recursive: true });
  return join(EVIDENCE, name);
};

export const resetApi = async (): Promise<void> => {
  await fetch(`${API}/dev/reset`, { method: "POST" });
  await setApiDown(false);
};

export const setApiDown = async (down: boolean): Promise<void> => {
  await fetch(`${API}/dev/down?on=${down ? "1" : "0"}`, { method: "POST" });
};

export const today = (): string => formatDate(dateFromUtcMs(Date.now()));

/** The device's fake Firebase guest: two pages with the same uid are two devices of one account. */
export const seedGuest = async (page: Page, uid: string): Promise<void> => {
  await page.addInitScript((value) => {
    localStorage.setItem("solitaire.online.fake-uid", value);
  }, uid);
};

const baseSettings = { autoMove: false, autoComplete: false, reducedMotion: true };

/** Stores a profile before the app boots, once (so reloads keep what the app saved since). */
export const seedProfile = async (page: Page, data: Record<string, unknown>): Promise<void> => {
  await page.addInitScript(
    ([payload]) => {
      if (!localStorage.getItem("solitaire.profile")) {
        localStorage.setItem("solitaire.profile", payload as string);
      }
    },
    [JSON.stringify({ v: 2, data: { onboardingDone: true, settings: baseSettings, ...data } })],
  );
};

/** A saved game of today's daily deal at the first position where auto-complete finishes it. */
export const nearlyWonDaily = (variant: "klondike" | "freecell" = "klondike") => {
  const date = today();
  const parsed = dateFromUtcMs(Date.now());
  const daily = dailyDeal(variant, parsed);
  if (daily === null) throw new Error("no daily deal");
  const line = certifiedSolution(daily.deal) ?? [];
  let session: Session = startSession(daily.deal);
  for (const m of line) {
    if (canAutoComplete(session.state)) break;
    session = playMove(session, m) as Session;
  }
  const game = {
    key: optionsKey(daily.deal.options),
    seed: daily.deal.seed,
    moves: encodeMoves(session.log),
    seconds: 180,
    hints: 0,
    undos: 0,
    dailyDate: date,
  };
  const games: Record<VariantId, typeof game | null> = {
    klondike: null,
    spider: null,
    freecell: null,
    [variant]: game,
  };
  return { games, totalMoves: line.length };
};

/** Settings, Online account, turn on: ends on the account panel. */
export const turnOnline = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Online account and cloud save" }).click();
  await page.getByRole("button", { name: "Turn on online features" }).click();
  await page.getByTestId("account-panel").waitFor();
};
