import type { Page } from "@playwright/test";
import type { Probe } from "../batch-06/probes";
import { countOf, dataOf, textAt } from "./kit";

const num = (text: string): number => {
  const value = Number.parseInt(/-?\d+/.exec(text)?.[0] ?? "", 10);
  return Number.isFinite(value) ? value : 0;
};

/** Tries used on the hole plus the running score of the seat's own panel: it moves after a shot. */
const putt =
  (root: string): Probe =>
  async (page: Page) => {
    const panel = await dataOf(
      page,
      `[data-testid='${root}-p1'] [data-testid='panel-p1'][data-own='true']`,
    );
    return panel ? Number(panel.used ?? 0) + Number(panel.score ?? 0) : 0;
  };

/**
 * What the first seat's own figure is in each game: shots taken, balls thrown, darts landed, canes
 * cut or throws made. A game that ignores every scripted touch stays at 0.
 */
export const PROBES_07: Readonly<Record<number, Probe>> = {
  8: putt("putt"),
  75: putt("mini"),
  100: putt("kick"),
  // Cup Toss: cups the rival lost, or the first ball thrown (the note under the table names it).
  11: async (page) => {
    const left = num(await textAt(page, "[data-testid='cup-left-p2']"));
    const note = await textAt(page, "[data-testid='cup-result-p1']");
    return Math.max(left > 0 ? 6 - left : 0, /^(You|Red):/.test(note) ? 1 : 0);
  },
  // Dart Board: darts of seat 1 on the board.
  23: (page) =>
    countOf(page, "[data-testid='dartboard-p1'] [data-testid^='dart-'][data-seat='p1']"),
  // Bamboo Slice: canes the rival lost, or throws made.
  44: async (page) => {
    const rival = await dataOf(page, "[data-testid='left-rival-p1']");
    const throws = num(await textAt(page, "[data-testid='throws-p1']"));
    return Math.max(rival ? 7 - Number(rival.left ?? 7) : 0, throws - 1);
  },
  68: async (page) => Number((await dataOf(page, "[data-testid='flicks-p1']"))?.flick ?? 0),
  // Ten Pin Bowling: frames of seat 1 that show at least one roll.
  79: (page) =>
    page.evaluate(() => {
      let filled = 0;
      for (const el of document.querySelectorAll(
        "[data-testid='bowl-p1'] [data-testid^='frame-p1-']",
      )) {
        if ((el.querySelector(".bw-frame__marks")?.textContent ?? "").trim() !== "") filled += 1;
      }
      return filled;
    }),
  // Bag Toss: bags thrown out of four in this round.
  60: async (page) => {
    const stack = await dataOf(page, "[data-testid='bag-stack-p1']");
    return stack ? 4 - Number(stack.count ?? 4) : 0;
  },
  // Rocket Barrage: hits of seat 1, or rockets in flight.
  49: async (page) => {
    const hits = num(await textAt(page, "[data-testid='rocket-hits-p1']"));
    const flying = await dataOf(page, "[data-testid='rocket-flying-p1']");
    return hits + Number(flying?.count ?? 0);
  },
};
