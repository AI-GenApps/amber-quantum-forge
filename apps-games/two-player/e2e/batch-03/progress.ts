import type { Page } from "@playwright/test";
import type { Drive } from "../batch-01/play";

/** Attributes that change with every touch on the zone, not with the game state. */
const NOISE = new Set(["data-pointers", "data-downs"]);

/** One string describing everything the match shows through data attributes, plus its scores. */
const signatureOf = (page: Page): Promise<string> =>
  page.evaluate(
    (noise) => {
      const root = document.querySelector("[data-testid='match']");
      if (!root) return "";
      const parts: string[] = [];
      for (const el of [root, ...root.querySelectorAll("*")]) {
        for (const attr of el.getAttributeNames()) {
          if (attr.startsWith("data-") && !noise.includes(attr)) {
            parts.push(
              `${el.getAttribute("data-testid") ?? el.tagName}.${attr}=${el.getAttribute(attr)}`,
            );
          }
        }
      }
      return parts.join("|");
    },
    [...NOISE],
  );

/** The values a data attribute takes on one test id, in any seat, for "the phase was left" checks. */
const valuesOf = (page: Page, testIds: readonly string[], attribute: string): Promise<string[]> =>
  page.evaluate(
    ([ids, attr]) => {
      const found: string[] = [];
      for (const id of ids ?? []) {
        const value = document.querySelector(`[data-testid='${id}']`)?.getAttribute(attr ?? "");
        if (value) found.push(value);
      }
      return found;
    },
    [testIds, attribute] as const,
  );

export interface Progress {
  /** Wraps a driver so the page state is sampled before the first pass and after every pass. */
  watch(drive: Drive): Drive;
  /** How many different states the match showed. A game that ignores every input stays at 1. */
  distinct(): number;
  /** Every value the attribute took on those test ids while the match ran. */
  seen(): ReadonlySet<string>;
}

/**
 * Watches observable progress while a scripted match runs. Counting accepted taps is not enough: a
 * tap lands on any element with a box, whether or not the game takes it. The match's data attributes
 * (turns, phases, dice, cards, scores) are what the game itself reports.
 */
export const trackProgress = (
  page: Page,
  phaseIds: readonly string[] = [],
  phaseAttribute = "data-phase",
): Progress => {
  const states = new Set<string>();
  const phases = new Set<string>();
  const sample = async (): Promise<void> => {
    states.add(await signatureOf(page));
    if (phaseIds.length > 0) {
      for (const value of await valuesOf(page, phaseIds, phaseAttribute)) phases.add(value);
    }
  };
  return {
    watch: (drive) => async (ctx) => {
      if (states.size === 0) await sample();
      const sent = await drive(ctx);
      await sample();
      return sent;
    },
    distinct: () => states.size,
    seen: () => phases,
  };
};
