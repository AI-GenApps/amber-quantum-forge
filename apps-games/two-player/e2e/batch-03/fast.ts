import type { Page } from "@playwright/test";
import type { Drive } from "../batch-01/play";
import { seatsOf } from "../batch-01/play";
import { tapId } from "../batch-02/touch";
import { tapEnabled } from "./dice";

/** Card ids of Tri-Match as the table shows them, in table order. */
const readTable = (page: Page): Promise<number[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-testid^='tm-card-p1-']")].map((el) =>
      Number(el.getAttribute("data-card")),
    ),
  );

const digit = (card: number, place: number): number => Math.floor(card / 3 ** place) % 3;
const isTrio = (a: number, b: number, c: number): boolean =>
  a !== b &&
  b !== c &&
  a !== c &&
  [0, 1, 2, 3].every((place) => (digit(a, place) + digit(b, place) + digit(c, place)) % 3 === 0);

/** Table indexes of a trio (or, when `wrong`, of three cards that are not one). */
export const trioOf = (
  cards: readonly number[],
  wrong: boolean,
): [number, number, number] | null => {
  for (let i = 0; i < cards.length; i += 1) {
    for (let j = i + 1; j < cards.length; j += 1) {
      for (let k = j + 1; k < cards.length; k += 1) {
        const ok = isTrio(cards[i] as number, cards[j] as number, cards[k] as number);
        if (ok !== wrong) return [i, j, k];
      }
    }
  }
  return null;
};

/**
 * #7 Tri-Match: the seat on turn presses Claim, then touches the three cards of a trio it works
 * out from the table. Every fifth claim picks three cards that are not a trio (a miss costs a point).
 */
export const triMatch: Drive = async ({ page, mode, n, cdp }) => {
  let sent = 0;
  const seats = seatsOf(mode);
  const seat = seats[n % seats.length] ?? "p1";
  const claim = page.getByTestId(`tm-claim-${seat}`);
  if ((await claim.count()) === 0) return 0;
  const state = await claim.getAttribute("data-state");
  if (state === "open") {
    if (await tapEnabled(page, cdp, `tm-claim-${seat}`)) sent += 1;
    await page.waitForTimeout(120);
  }
  if ((await claim.getAttribute("data-state")) === "mine") {
    const picks = trioOf(await readTable(page), n % 5 === 4);
    for (const index of picks ?? []) {
      if (await tapId(page, cdp, `tm-card-${seat}-${index}`)) sent += 1;
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(700);
  }
  return sent;
};

/** Symbol names on one card of Common Symbol, with the test id each sits under. */
const readCard = (page: Page, seat: "p1" | "p2"): Promise<Map<string, string>> =>
  page
    .locator(`[data-testid^='cs-sym-${seat}-']`)
    .evaluateAll((els) =>
      els.map((el) => [el.getAttribute("data-symbol") ?? "", el.getAttribute("data-testid") ?? ""]),
    )
    .then((pairs) => new Map(pairs as [string, string][]));

/**
 * #13 Common Symbol: both cards are on screen, so the shared symbol is found by comparing them.
 * Seats take turns being first; every fifth deal the seat first touches a wrong symbol.
 */
export const commonSymbol: Drive = async ({ page, mode, n, cdp }) => {
  const p1 = await readCard(page, "p1");
  const p2 = await readCard(page, "p2");
  const shared = [...p1.keys()].find((name) => p2.has(name));
  if (!shared) {
    await page.waitForTimeout(150);
    return 0;
  }
  const seats = seatsOf(mode);
  const seat = seats[n % seats.length] ?? "p1";
  const own = seat === "p1" ? p1 : p2;
  let sent = 0;
  if (n % 5 === 4) {
    const wrong = [...own.entries()].find(([name]) => name !== shared)?.[1];
    if (wrong && (await tapId(page, cdp, wrong))) sent += 1;
    await page.waitForTimeout(150);
  }
  const target = own.get(shared);
  if (target && (await tapEnabled(page, cdp, target))) sent += 1;
  await page.waitForTimeout(950);
  return sent;
};

const toppingTile = (page: Page, seat: string, name: string): Promise<string | null> =>
  page.evaluate(
    ([s, wanted]) => {
      const tile = [...document.querySelectorAll(`[data-testid^='tm-tile-${s}-']`)].find(
        (el) => el.getAttribute("aria-label") === `Add ${wanted}`,
      );
      return tile?.getAttribute("data-testid") ?? null;
    },
    [seat, name] as const,
  );

const readPizza = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [1, 2, 3, 4]
      .map((spot) =>
        document
          .querySelector(`[data-testid='tm-pizza-p1-spot-${spot}']`)
          ?.getAttribute("data-topping"),
      )
      .filter((name): name is string => typeof name === "string" && name !== "hidden"),
  );

const stageOf = async (page: Page): Promise<string> =>
  (await page.getByTestId("tm-p1").getAttribute("data-stage")) ?? "";

/**
 * #81 Topping Memory: watch the demo on the first pizza (every seat sees the same order), then
 * place the toppings from the tray and ring the bell. The second seat gets one topping wrong on
 * every third round, so both a right and a wrong pizza are played.
 */
export const toppingMemory: Drive = async ({ page, mode, n, cdp }) => {
  let sent = 0;
  let pattern: string[] = [];
  for (let spins = 0; spins < 200; spins += 1) {
    const stage = await stageOf(page);
    if (stage === "demo") pattern = await readPizza(page);
    if (stage === "build") break;
    if (stage === "over" || stage === "ready") return sent;
    await page.waitForTimeout(100);
  }
  if (pattern.length === 0) return sent;
  for (const seat of seatsOf(mode)) {
    const order = seat === "p2" && n % 3 === 2 ? [...pattern].reverse() : pattern;
    for (const name of order) {
      const tile = await toppingTile(page, seat, name);
      if (tile && (await tapId(page, cdp, tile))) sent += 1;
      await page.waitForTimeout(110);
    }
  }
  for (const seat of seatsOf(mode)) {
    if (await tapEnabled(page, cdp, `tm-bell-${seat}`)) sent += 1;
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(600);
  return sent;
};
