import type { Page } from "@playwright/test";
import { beatHits } from "./timing";

/**
 * How much the seats show so far: laps, points, goals, throws. A game whose seats ignore every
 * scripted touch stays at 0, so "the best value seen was above 0" proves the input was taken and
 * counted (the probes of batches 4 and 5 work the same way).
 */
export type Probe = (page: Page) => Promise<number>;

const numbers = (page: Page, ids: readonly string[]): Promise<number> =>
  page.evaluate((list) => {
    let total = 0;
    for (const id of list) {
      const text = document.querySelector(`[data-testid='${id}']`)?.textContent ?? "";
      const value = Number.parseInt(/-?\d+/.exec(text)?.[0] ?? "", 10);
      if (Number.isFinite(value)) total += value;
    }
    return total;
  }, ids);

const dataSum = (page: Page, ids: readonly string[], attr: string): Promise<number> =>
  page.evaluate(
    ([list, name]) => {
      let total = 0;
      for (const id of list ?? []) {
        total += Number(
          document.querySelector(`[data-testid='${id}']`)?.getAttribute(name ?? "") ?? 0,
        );
      }
      return total;
    },
    [ids, attr] as const,
  );

/** Each probe reads the first seat's own figure: that is the seat the scripts play properly. */
export const PROBES: Readonly<Record<number, Probe>> = {
  // Track Racers: distance driven (the round restarts at 0, the best value is kept).
  17: (page) => dataSum(page, ["car-p1-p1"], "data-s"),
  30: (page) => numbers(page, ["knife-score-p1"]),
  50: (page) => dataSum(page, ["hud-p1"], "data-own"),
  78: (page) => numbers(page, ["castle-points-p1"]),
  // Beat Match: points can sit at 0 under a run of late taps, so accepted Perfect or Good hits count too.
  109: async (page) => beatHits.count + (await numbers(page, ["beat-points-p1"])),
  21: (page) => numbers(page, ["flip-metres-p1"]),
  20: (page) => numbers(page, ["shot-score-p1"]),
  38: (page) => numbers(page, ["spot-score-p1"]),
  // Snow Fight: throws made so far (a landed ball is the proof the pull was taken).
  3: (page) => dataSum(page, ["snow-p1"], "data-throw"),
  18: (page) => dataSum(page, ["hud-p1"], "data-own"),
};
