import type { Drive } from "../batch-01/play";
import { seatsOf } from "../batch-01/play";
import { selectThenMove } from "../batch-02/drivers";
import { tapId } from "../batch-02/touch";
import { tapEnabled } from "./dice";

const moveBackgammon = selectThenMove((seat) => `bg-key-${seat}-`);

/** #26 Backgammon: roll, then lift a checker with a touch and put it on a ringed landing. */
export const backgammon: Drive = async (ctx) => {
  const { page, mode, cdp } = ctx;
  let sent = 0;
  for (const seat of seatsOf(mode)) {
    if (await tapEnabled(page, cdp, `bg-roll-${seat}`)) {
      sent += 1;
      await page.waitForTimeout(900);
    }
  }
  sent += await moveBackgammon(ctx);
  return sent;
};

/**
 * #1 Card Chase: touch the deck to draw, touch a ringed pawn, touch it again to confirm (a swap
 * card takes a ringed rival pawn instead).
 */
export const cardChase: Drive = async ({ page, mode, n, cdp }) => {
  let sent = 0;
  for (const seat of seatsOf(mode)) {
    const root = page.getByTestId(`cc-seat-${seat}`);
    if ((await root.count()) === 0 || (await root.getAttribute("data-mine")) !== "true") continue;
    if ((await root.getAttribute("data-phase")) === "draw") {
      const deck = page.getByTestId(`cc-deck-${seat}`);
      if (
        (await deck.getAttribute("data-active")) === "true" &&
        (await tapId(page, cdp, `cc-deck-${seat}`))
      ) {
        sent += 1;
        await page.waitForTimeout(900);
      }
      continue;
    }
    const mine = await page
      .locator(`[data-testid^='cc-pawn-${seat}-mine-'][data-movable='true']`)
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-testid") ?? ""));
    const id = mine[n % Math.max(mine.length, 1)];
    if (!id || !(await tapId(page, cdp, id))) continue;
    sent += 1;
    await page.waitForTimeout(250);
    const rival = await page
      .locator(`[data-testid^='cc-pawn-${seat}-rival-'][data-target='true']`)
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-testid") ?? ""));
    const second = rival[0] ?? id;
    if (await tapId(page, cdp, second)) sent += 1;
    await page.waitForTimeout(1_000);
  }
  return sent;
};
