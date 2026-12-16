import type { CDPSession, Page } from "@playwright/test";
import { errors } from "@playwright/test";
import { type PlayMode, readMatch, shot } from "../helpers/index";

/** What a driver sees on each pass: the page, the mode, a pass counter and a shared touch session. */
export interface DriveContext {
  page: Page;
  mode: PlayMode;
  /** 0, 1, 2 ... one per pass; drivers vary their choices with it so a run is deterministic. */
  n: number;
  cdp: CDPSession;
}

/** One pass of scripted input. Returns how many inputs the page accepted (0 when nothing was open). */
export type Drive = (ctx: DriveContext) => Promise<number>;

export interface PlayResult {
  inputs: number;
  /** True when the match reached its result screen inside the time limit. */
  finished: boolean;
  passes: number;
}

export const PLAY_LIMIT_MS = 60_000;
const IDLE_POLL_MS = 150;

/** Seats that take scripted input: both for a friend match, only the bottom one against a bot. */
export const seatsOf = (mode: PlayMode): readonly ("p1" | "p2")[] =>
  mode === "friend" ? ["p1", "p2"] : ["p1"];

/**
 * Clicks a test id when it exists and is enabled. Returns false when there was nothing to press, or
 * the element changed under the pointer (a bot move or a round change); real failures still throw.
 */
export const press = async (page: Page, testId: string, nth = 0): Promise<boolean> => {
  const target = page.getByTestId(testId).nth(nth);
  if ((await target.count()) === 0 || !(await target.isEnabled())) return false;
  try {
    await target.click({ timeout: 2_000 });
    return true;
  } catch (error) {
    if (error instanceof errors.TimeoutError) return false;
    throw error;
  }
};

/** Ids of the elements that match a test-id prefix and are not disabled, in document order. */
export const enabledIds = (page: Page, prefix: string): Promise<string[]> =>
  page.evaluate((start) => {
    const found: string[] = [];
    for (const el of document.querySelectorAll(`[data-testid^='${start}']`)) {
      if (!el.hasAttribute("disabled")) found.push(el.getAttribute("data-testid") ?? "");
    }
    return found;
  }, prefix);

/** Plays the game with a driver until the match ends or the time is up, shooting the mid-game frame. */
export const play = async (
  page: Page,
  drive: Drive,
  mode: PlayMode,
  shotName: string,
  limitMs = PLAY_LIMIT_MS,
): Promise<PlayResult> => {
  const cdp = await page.context().newCDPSession(page);
  const started = Date.now();
  let inputs = 0;
  let passes = 0;
  let shotTaken = false;
  while (Date.now() - started < limitMs) {
    const { phase } = await readMatch(page);
    if (phase === "match-end") break;
    if (phase !== "playing") {
      await page.waitForTimeout(IDLE_POLL_MS);
      continue;
    }
    const accepted = await drive({ page, mode, n: passes, cdp });
    passes += 1;
    inputs += accepted;
    if (!shotTaken && inputs >= 3) {
      await shot(page, `${shotName}.png`);
      shotTaken = true;
    }
    if (accepted === 0) await page.waitForTimeout(IDLE_POLL_MS);
  }
  const finished = (await readMatch(page)).phase === "match-end";
  if (!shotTaken) await shot(page, `${shotName}.png`);
  if (finished) await shot(page, `${shotName}-result.png`);
  return { inputs, finished, passes };
};
