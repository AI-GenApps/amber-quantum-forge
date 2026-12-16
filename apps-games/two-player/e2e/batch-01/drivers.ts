import { createTouchDevice, freshTouchId, runScript, seatPoint } from "../helpers/index";
import { type Drive, enabledIds, press, seatsOf } from "./play";
import { dealerSeat, readQuestion, readSnapDeal, solveSnap } from "./reads";

/** Press the n-th enabled control whose test id starts with `prefix(seat)`, for each seat in turn. */
const pressOne =
  (prefix: (seat: "p1" | "p2") => string): Drive =>
  async ({ page, mode, n }) => {
    let sent = 0;
    for (const seat of seatsOf(mode)) {
      const ids = await enabledIds(page, prefix(seat));
      const id = ids[(n * 3) % Math.max(ids.length, 1)];
      if (id && (await press(page, id))) sent += 1;
    }
    return sent;
  };

/** #33 Tic Tac Toe: the seat to move taps an empty square; the board only offers legal squares. */
export const ticTacToe: Drive = async (ctx) => {
  const sent = await pressOne((seat) => `board-${seat}-tap-`)(ctx);
  await ctx.page.waitForTimeout(250);
  return sent;
};

/**
 * #103 Four in a Row: press, slide a little and lift on a column of the seat to move. The invisible
 * column buttons only mark where each column is; the finger goes through the seat's touch zone.
 */
export const fourInARow: Drive = async ({ page, mode, n, cdp }) => {
  const device = createTouchDevice(cdp);
  let sent = 0;
  for (const seat of seatsOf(mode)) {
    const ids = await enabledIds(page, `fiar-col-${seat}-`);
    const id = ids[(n * 3) % Math.max(ids.length, 1)];
    const box = id ? await page.getByTestId(id).boundingBox() : null;
    if (!box) continue;
    const finger = freshTouchId();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await device.down([{ x, y, id: finger }]);
    await device.move([{ x: x + 3, y: y + 3, id: finger }]);
    await device.up([finger]);
    sent += 1;
  }
  await page.waitForTimeout(450);
  return sent;
};

/** #67 Snakes & Ladders: the seat to move taps Roll; the other seat's button is disabled. */
export const snakesLadders: Drive = async ({ page, mode }) => {
  let sent = 0;
  for (const seat of seatsOf(mode)) if (await press(page, `roll-${seat}`)) sent += 1;
  await page.waitForTimeout(300);
  return sent;
};

/** #35 Pair Flip: the seat to move flips face-down cards; a mismatch locks input for a second. */
export const pairFlip: Drive = async (ctx) => {
  const sent = await pressOne((seat) => `card-${seat}-`)(ctx);
  await ctx.page.waitForTimeout(350);
  return sent;
};

/** #31 Tug of War: both thumbs mash their own half, red harder than blue, through real touch. */
export const tugOfWar: Drive = async ({ page, mode, cdp }) => {
  await runScript(page, [{ kind: "taps", seat: "p1", count: 12, gapMs: 25 }], { cdp });
  if (mode === "friend") {
    await runScript(page, [{ kind: "taps", seat: "p2", count: 6, gapMs: 25 }], { cdp });
  }
  return mode === "friend" ? 18 : 12;
};

const PICKS = ["rock", "paper", "scissors"] as const;

/** #37 Rock Paper Scissors: each seat locks one throw per window; the two seats pick different throws. */
export const rockPaperScissors: Drive = async ({ page, mode, n }) => {
  let sent = 0;
  for (const [index, seat] of seatsOf(mode).entries()) {
    const pick = PICKS[(n + index * 2) % 3] ?? "rock";
    if (await press(page, `rps-${pick}-${seat}`)) sent += 1;
  }
  await page.waitForTimeout(200);
  return sent;
};

/** #4 Shape Snap: the card is read from the page; red and blue take the cards in turn. */
export const shapeSnap: Drive = async ({ page, mode, n }) => {
  const deal = await readSnapDeal(page);
  if (!deal) return 0;
  const index = solveSnap(deal);
  const seat = dealerSeat(mode, n);
  return (await press(page, `snap-item-${seat}-${index}`)) ? 1 : 0;
};

/** #56 Quick Math: the sum is read from the page, solved here, and the right pill is tapped. */
export const quickMath: Drive = async ({ page, mode, n }) => {
  const question = await readQuestion(page);
  if (!question) return 0;
  const seat = dealerSeat(mode, n);
  return (await press(page, `qm-pill-${seat}-${question.answerIndex}`)) ? 1 : 0;
};

/** #73 Air Hockey: both paddles sweep across their own half with a finger each, at the same time. */
export const airHockey: Drive = async ({ page, mode, cdp }) => {
  const device = createTouchDevice(cdp);
  const ids = { p1: freshTouchId(), p2: freshTouchId() };
  const frame = async (seat: "p1" | "p2", fx: number, fy: number) => ({
    ...(await seatPoint(page, seat, [fx, fy])),
    id: ids[seat],
  });
  const seats = seatsOf(mode);
  await device.down(await Promise.all(seats.map((seat) => frame(seat, 0.5, 0.8))));
  const steps = 24;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = 0.5 + 0.38 * Math.sin(t * Math.PI * 4);
    const y = 0.8 - 0.55 * Math.abs(Math.sin(t * Math.PI * 2));
    await device.move(await Promise.all(seats.map((seat) => frame(seat, x, y))));
    await page.waitForTimeout(35);
  }
  await device.release();
  return seats.length;
};

/** #25 Cliff Cannons: the seat to move stops the angle bar, then the power bar, at uneven moments. */
export const cannonDuel: Drive = async ({ page, mode, n }) => {
  let sent = 0;
  for (const seat of seatsOf(mode)) if (await press(page, `stop-${seat}`)) sent += 1;
  await page.waitForTimeout(300 + ((n * 211) % 900));
  return sent;
};
