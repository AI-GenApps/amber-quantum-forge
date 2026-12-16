import type { Drive } from "../batch-01/play";
import { enabledIds, press, seatsOf } from "../batch-01/play";
import { pick, tapId, tapSpot } from "./touch";

/**
 * Scripted per-seat input for the grid-turn games of batch 2. Every driver reads what the seat
 * to move may do from the page (the controls the view offers only that seat), then touches the
 * board through the seat zone, as a thumb would. Only the seat to move has anything to touch, so
 * one pass over both seats plays one move.
 */

/** Touch the centre of the n-th control whose test id starts with `prefix(seat)`. */
const touchOne =
  (prefix: (seat: "p1" | "p2") => string, settleMs = 350): Drive =>
  async ({ page, mode, n, cdp }) => {
    let sent = 0;
    for (const seat of seatsOf(mode)) {
      const id = pick(await enabledIds(page, prefix(seat)), n);
      if (id && (await tapId(page, cdp, id))) sent += 1;
    }
    await page.waitForTimeout(settleMs);
    return sent;
  };

/**
 * Select-then-move games: the first touch lands on a piece, which lights its destinations; the
 * controls that appear after it are the destinations, and the second touch goes to one of them.
 */
export const selectThenMove =
  (prefix: (seat: "p1" | "p2") => string, promotion?: (seat: "p1" | "p2") => string): Drive =>
  async ({ page, mode, n, cdp }) => {
    let sent = 0;
    for (const seat of seatsOf(mode)) {
      const before = await enabledIds(page, prefix(seat));
      const piece = pick(before, n);
      if (!piece || !(await tapId(page, cdp, piece))) continue;
      sent += 1;
      await page.waitForTimeout(120);
      const after = await enabledIds(page, prefix(seat));
      const targets = after.filter((id) => !before.includes(id));
      const target = pick(targets, n, 5);
      if (target && (await tapId(page, cdp, target))) sent += 1;
      if (promotion) {
        await page.waitForTimeout(120);
        await press(page, promotion(seat));
      }
    }
    await page.waitForTimeout(400);
    return sent;
  };

/**
 * #9 Super Tic Tac Toe: press a legal cell of the 9x9 grid and lift on it. An empty cell has no
 * box of its own, so the point is worked out inside the tile of its small board.
 */
export const superTicTacToe: Drive = async ({ page, mode, n, cdp }) => {
  let sent = 0;
  for (const seat of seatsOf(mode)) {
    const prefix = `sttt-cell-${seat}-`;
    const id = pick(await enabledIds(page, prefix), n);
    if (!id) continue;
    const [board, cell] = id.slice(prefix.length).split("-").map(Number);
    const tile = page
      .getByTestId(`sttt-board-${seat}-board-${board}`)
      .locator(".sttt-tile")
      .first();
    const box = await tile.boundingBox();
    if (!box || cell === undefined) continue;
    // The tile is drawn upright for p1 and turned half a turn for p2, so a cell sits mirrored.
    const col = (cell % 3) + 0.5;
    const row = Math.floor(cell / 3) + 0.5;
    const fx = seat === "p1" ? col / 3 : 1 - col / 3;
    const fy = seat === "p1" ? row / 3 : 1 - row / 3;
    await tapSpot(cdp, { x: box.x + box.width * fx, y: box.y + box.height * fy });
    sent += 1;
  }
  await page.waitForTimeout(350);
  return sent;
};

/** #45 Checkers: tap a piece that may move, then one of its dots. */
export const checkers: Drive = selectThenMove((seat) => `ck-sq-${seat}-`);

/** #90 Reversi: tap one of the ringed squares of the seat to move. */
export const reversi: Drive = touchOne((seat) => `rev-hint-${seat}-`, 450);

/** #58 Mancala: tap a pit with stones; the sowing locks touches while it plays. */
export const mancala: Drive = touchOne((seat) => `mancala-tap-${seat}-`, 700);

/** #84 Dots and Boxes: tap the middle of an undrawn line. */
export const dotsAndBoxes: Drive = touchOne((seat) => `dab-pick-${seat}-`, 350);

/** #64 Dot Bloom: tap one of your own cells to add a dot. */
export const dotBloom: Drive = touchOne((seat) => `bd-btn-${seat}-`, 900);

/** #74 Chess: tap a piece, then a destination; a promotion takes the queen. */
export const chess: Drive = selectThenMove(
  (seat) => `chs-key-${seat}-`,
  (seat) => `chs-promo-${seat}-queen`,
);
