import type { CDPSession, Page } from "@playwright/test";
import { attrAt, centreOf, type Pt, unit, wait } from "../batch-08/kit";
import { createTouchDevice, freshTouchId } from "../helpers/index";

export { attrAt, centreOf, type Pt, unit, wait };

/** `[data-testid='root'] [data-testid='id']`: one seat's copy of an element that both seats draw. */
export const within = (root: string, id: string): string =>
  `[data-testid='${root}'] [data-testid='${id}']`;

/** One finger's journey: where it lands and where it ends, in screen pixels. */
export interface Journey {
  from: Pt;
  to: Pt;
}

export interface TravelOptions {
  /** Moves between the landing and the end. */
  steps?: number;
  stepMs?: number;
  /** How long the fingers stay down after the last move. */
  holdMs?: number;
}

/**
 * Every journey at once: all fingers land in one touch event, move in a straight line to their
 * ends in the same steps and lift together. Screen space (the shell turns the top seat's touches).
 */
export const together = async (
  cdp: CDPSession,
  journeys: readonly Journey[],
  { steps = 6, stepMs = 20, holdMs = 40 }: TravelOptions = {},
): Promise<void> => {
  if (journeys.length === 0) return;
  const device = createTouchDevice(cdp);
  const ids = journeys.map(() => freshTouchId());
  await device.down(journeys.map((j, i) => ({ ...j.from, id: ids[i] as number })));
  for (let step = 1; step <= steps; step += 1) {
    await wait(stepMs);
    const t = step / steps;
    await device.move(
      journeys.map((j, i) => ({
        id: ids[i] as number,
        x: j.from.x + (j.to.x - j.from.x) * t,
        y: j.from.y + (j.to.y - j.from.y) * t,
      })),
    );
  }
  await wait(holdMs);
  await device.up(ids);
};

/** The point `length` pixels from `from`, away from `target`: where a pull-back finger ends. */
export const pullAway = (from: Pt, target: Pt, length: number): Pt => {
  const dir = unit(from, target);
  return { x: from.x - dir.dx * length, y: from.y - dir.dy * length };
};

export interface Found {
  id: string;
  x: number;
  y: number;
}

/** Screen centres and test ids of every element whose test id starts with `prefix` under `root`. */
export const centresOf = (page: Page, root: string, prefix: string): Promise<Found[]> =>
  page.evaluate(
    ([scope, start]) => {
      const found: { id: string; x: number; y: number }[] = [];
      const base = document.querySelector(`[data-testid='${scope}']`);
      for (const el of base?.querySelectorAll(`[data-testid^='${start}']`) ?? []) {
        const r = el.getBoundingClientRect();
        found.push({
          id: el.getAttribute("data-testid") ?? "",
          x: r.x + r.width / 2,
          y: r.y + r.height / 2,
        });
      }
      return found;
    },
    [root, prefix] as const,
  );

/** The one with the smallest distance to `from`, or null. */
export const nearestOf = (found: readonly Found[], from: Pt): Found | null =>
  [...found].sort(
    (a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y),
  )[0] ?? null;

/** What a stick drive asks for at each step: a screen-space heading for one seat. */
export type Heading = (
  page: Page,
  seat: "p1" | "p2",
  step: number,
  n: number,
) => Promise<{ dx: number; dy: number }>;
