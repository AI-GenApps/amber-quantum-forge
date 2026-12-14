import type { Drive } from "../batch-01/play";
import { enabledIds, press, seatsOf } from "../batch-01/play";
import { dragSpot, pick, spotOf, tapId, tapSpot } from "./touch";

/** #55 Bubble Nim: most passes press one bubble; every third slides along the row over a run. */
export const bubbleNim: Drive = async ({ page, mode, n, cdp }) => {
  let sent = 0;
  for (const seat of seatsOf(mode)) {
    const prefix = `bn-btn-${seat}-`;
    const open = await enabledIds(page, prefix);
    const id = pick(open, n);
    if (!id) continue;
    const [row, col] = id.slice(prefix.length).split("-").map(Number);
    const next = `${prefix}${row}-${(col ?? 0) + 1}`;
    const from = await spotOf(page, id);
    const to = n % 3 === 2 && open.includes(next) ? await spotOf(page, next) : null;
    if (from && to) {
      await dragSpot(page, cdp, from, to, 4);
      sent += 1;
    } else if (from) {
      await tapSpot(cdp, from);
      sent += 1;
    }
  }
  await page.waitForTimeout(500);
  return sent;
};

/**
 * #6 Wall Dash: step the pawn to a ringed cell; every fourth pass the seat drops a wall instead,
 * pressing the board in wall mode and lifting, then goes back to step mode.
 */
export const wallDash: Drive = async ({ page, mode, n, cdp }) => {
  let sent = 0;
  for (const seat of seatsOf(mode)) {
    const board = `wd-board-${seat}`;
    const steps = await enabledIds(page, `${board}-step-`);
    if (steps.length === 0) continue;
    if (n % 4 === 3 && (await press(page, `wd-mode-${seat}-wall`))) {
      const box = await page.getByTestId(board).boundingBox();
      if (box) {
        const x = box.x + box.width * (0.3 + 0.1 * (n % 5));
        const y = box.y + box.height * (0.35 + 0.05 * (n % 4));
        await dragSpot(page, cdp, { x, y }, { x: x + 6, y: y + 4 }, 3);
      }
      await page.waitForTimeout(250);
      await press(page, `wd-mode-${seat}-step`);
      sent += 1;
      if ((await enabledIds(page, `${board}-step-`)).length === 0) continue;
    }
    const id = pick(await enabledIds(page, `${board}-step-`), n, 3);
    if (id && (await tapId(page, cdp, id))) sent += 1;
  }
  await page.waitForTimeout(450);
  return sent;
};

/**
 * #96 Fleet Hunt: place by Random then Ready, hand the device over when the screen asks, aim by
 * tapping the sea and press Fire. A seat only has controls while it is its turn.
 */
export const fleetHunt: Drive = async ({ page, mode, n, cdp }) => {
  let sent = 0;
  if (await press(page, "pass-device-ready")) sent += 1;
  for (const seat of seatsOf(mode)) {
    if (await press(page, `fh-random-${seat}`)) {
      await page.waitForTimeout(200);
      if (await press(page, `fh-ready-${seat}`)) sent += 1;
      continue;
    }
    const cells = await enabledIds(page, `fh-key-${seat}-`);
    const cell = pick(cells, n, 11);
    if (cell && (await tapId(page, cdp, cell))) {
      await page.waitForTimeout(150);
      if (await press(page, `fh-fire-${seat}`)) sent += 1;
    }
  }
  await page.waitForTimeout(500);
  return sent;
};
