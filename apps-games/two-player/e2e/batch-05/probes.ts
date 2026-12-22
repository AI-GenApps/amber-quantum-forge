import type { Page } from "@playwright/test";

/**
 * How much the seats show so far: points, segments, hits, baskets, survival. A game whose seats
 * ignore every scripted touch stays at 0, so "the best value seen was above 0" proves the input
 * was taken and counted (the batch 4 probes work the same way).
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

export const PROBES: Readonly<Record<number, Probe>> = {
  57: (page) => numbers(page, ["timber-count-p1", "timber-rival-p1"]),
  59: (page) => numbers(page, ["hammer-total-p1", "hammer-rival-total-p1"]),
  61: (page) => dataSum(page, ["hop-p1"], "data-points"),
  69: async (page) =>
    (await dataSum(page, ["wheelie-time-p1"], "data-steps")) +
    (await dataSum(page, ["wheelie-rival-p1"], "data-time")),
  77: (page) => numbers(page, ["reel-points-p1", "reel-rival-p1"]),
  80: (page) =>
    page.evaluate(
      () =>
        Number(
          document.querySelector("[data-testid='cheese-own-p1']")?.getAttribute("data-count") ?? 0,
        ) +
        Number(
          document.querySelector("[data-testid='cheese-rival-p1']")?.getAttribute("data-count") ??
            0,
        ),
    ),
  82: (page) =>
    page.evaluate(
      () =>
        Number.parseFloat(
          document.querySelector("[data-testid='spike-time-p1'] .duo-hud__value")?.textContent ??
            "0",
        ) || 0,
    ),
  87: (page) => numbers(page, ["hoop-count-p1", "hoop-rival-p1"]),
  91: (page) => dataSum(page, ["road-p1"], "data-time"),
  93: (page) =>
    page.evaluate(
      () =>
        Number(
          document
            .querySelector("[data-testid='stampede-cleared-p1']")
            ?.getAttribute("data-count") ?? 0,
        ) +
        Number(
          document.querySelector("[data-testid='stampede-rival-p1']")?.getAttribute("data-count") ??
            0,
        ),
    ),
};
