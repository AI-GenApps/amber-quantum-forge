import type { Page } from "@playwright/test";

/**
 * How much has been scored so far, read from the page: the numbers the seats show for both
 * players. A game whose seats ignore every input stays at 0, so "the best value seen was above 0"
 * proves the scripted input was taken and counted, which a tap counter cannot.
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
  34: (page) => numbers(page, ["palm-score-mine-p1", "palm-score-rival-p1"]),
  42: (page) => numbers(page, ["sushi-score-p1", "sushi-rival-p1"]),
  43: (page) => numbers(page, ["mole-score-p1", "mole-rival-p1"]),
  47: (page) =>
    page
      .locator(
        "[data-testid='gem-pips-p1'] [data-on='true'], [data-testid='gem-rival-p1'] [data-on='true']",
      )
      .count(),
  70: (page) => numbers(page, ["gators-score-p1", "gators-rival-p1"]),
  72: (page) => numbers(page, ["sumo-taps-p1", "sumo-rival-p1"]),
  76: (page) => dataSum(page, ["splat-p1"], "data-cells-mine"),
  83: (page) => numbers(page, ["hp-throws-p1", "hp-rival-p1"]),
  105: (page) => numbers(page, ["cash-own-p1", "cash-rival-p1"]),
  110: (page) => numbers(page, ["fruit-score-p1", "fruit-rival-p1"]),
};
