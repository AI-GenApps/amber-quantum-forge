import type { Page } from "@playwright/test";
import type { Drive } from "../batch-01/play";
import { enabledIds, seatsOf } from "../batch-01/play";
import { pick, tapId } from "../batch-02/touch";

type SeatId = "p1" | "p2";

/** Touches a control only when it is on screen and enabled; returns whether a touch went out. */
export const tapEnabled = async (
  page: Page,
  cdp: Parameters<typeof tapId>[1],
  testId: string,
): Promise<boolean> => {
  const target = page.getByTestId(testId).first();
  if ((await target.count()) === 0 || !(await target.isEnabled())) return false;
  return tapId(page, cdp, testId);
};

/**
 * Dice Sheet and Dice Sheet 2: roll, sometimes hold a die and roll again, then pick an open row
 * and press the same button to write it. The button reads "roll" or "score" by itself.
 */
export const diceSheet: Drive = async ({ page, mode, n, cdp }) => {
  let sent = 0;
  for (const seat of seatsOf(mode)) {
    const root = page.getByTestId(`ds-${seat}`);
    if ((await root.count()) === 0 || (await root.getAttribute("data-turn")) !== "yours") continue;
    const left = Number(await root.getAttribute("data-rolls-left"));
    const button = `ds-roll-${seat}`;
    if (left === 3) {
      if (await tapEnabled(page, cdp, button)) sent += 1;
      await page.waitForTimeout(900);
      continue;
    }
    if (left > 0 && n % 3 === 0) {
      if (await tapEnabled(page, cdp, `ds-die-${seat}-${n % 5}`)) sent += 1;
      await page.waitForTimeout(150);
      if (await tapEnabled(page, cdp, button)) sent += 1;
      await page.waitForTimeout(900);
      continue;
    }
    const row = pick(await enabledIds(page, `ds-row-${seat}-`), n, 5);
    if (row && (await tapId(page, cdp, row))) {
      sent += 1;
      await page.waitForTimeout(150);
      if (await tapEnabled(page, cdp, button)) sent += 1;
    }
    await page.waitForTimeout(350);
  }
  return sent;
};

interface BoxRead {
  open: number[];
  total: number;
  rollOn: boolean;
}

const readBox = (page: Page, seat: SeatId): Promise<BoxRead> =>
  page.evaluate((s) => {
    const open = [...document.querySelectorAll(`[data-testid^='tile-${s}-']`)]
      .filter((el) => el.getAttribute("data-state") !== "shut")
      .map((el) => Number(el.getAttribute("data-testid")?.split("-").pop()));
    const dice = [0, 1].map((i) =>
      Number(document.querySelector(`[data-testid='die-${s}-${i}']`)?.getAttribute("data-value")),
    );
    const roll = document.querySelector(`[data-testid='roll-${s}']`);
    return {
      open,
      total: (dice[0] ?? 0) + (dice[1] ?? 0),
      rollOn: !!roll && !roll.hasAttribute("disabled"),
    };
  }, seat);

/** The first set of open tiles, tried from the high end, that adds up to the roll. */
export const tilesFor = (open: readonly number[], total: number): number[] | null => {
  const sorted = [...open].sort((a, b) => b - a);
  const walk = (from: number, left: number, got: number[]): number[] | null => {
    if (left === 0) return got;
    for (let i = from; i < sorted.length; i += 1) {
      const tile = sorted[i] as number;
      if (tile > left) continue;
      const found = walk(i + 1, left - tile, [...got, tile]);
      if (found) return found;
    }
    return null;
  };
  return walk(0, total, []);
};

/** #92 Shut the Box: roll, then touch tiles that add up to the roll and press Shut. */
export const shutTheBox: Drive = async ({ page, mode, cdp }) => {
  let sent = 0;
  for (const seat of seatsOf(mode)) {
    if (await tapEnabled(page, cdp, `roll-${seat}`)) {
      sent += 1;
      await page.waitForTimeout(1_100);
      continue;
    }
    const tiles = await enabledIds(page, `tile-${seat}-`);
    if (tiles.length === 0) continue;
    const read = await readBox(page, seat);
    const set = tilesFor(read.open, read.total);
    if (!set) continue;
    for (const tile of set) {
      if (await tapId(page, cdp, `tile-${seat}-${tile}`)) sent += 1;
      await page.waitForTimeout(120);
    }
    if (await tapEnabled(page, cdp, `shut-${seat}`)) sent += 1;
    await page.waitForTimeout(500);
  }
  return sent;
};
