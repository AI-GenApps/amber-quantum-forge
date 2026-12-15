import type { Drive } from "../batch-01/play";
import type { SeatId } from "../helpers/index";
import { readAll, seatsFor, tapPoint, wait } from "./seat";

/** Taps the first element of a list a seat can reach; true when it tapped. */
const tapFirst = async (
  cdp: Parameters<Drive>[0]["cdp"],
  targets: readonly { x: number; y: number }[],
  pick: number,
): Promise<boolean> => {
  const target = targets[pick % Math.max(targets.length, 1)];
  if (!target) return false;
  await tapPoint(cdp, target, 30);
  return true;
};

/** #42 Sushi Snatch: eat dishes in the seat's half, rice balls first; now and then a chilli pot or an empty spot. */
export const sushiSnatch = (): Drive => {
  let passes = 0;
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    passes += 1;
    for (const seat of seatsFor(mode)) {
      const dishes = (await readAll(page, `[data-testid^='dish-${seat}-']`)).filter(
        (d) => d.data.mine === "true",
      );
      const wanted = dishes.filter((d) => d.data.kind === "rice");
      const food = dishes.filter((d) => d.data.kind !== "decoy");
      const decoys = dishes.filter((d) => d.data.kind === "decoy");
      let list = wanted.length > 0 ? wanted : food;
      if (passes % 9 === 4 && decoys.length > 0) list = decoys;
      if (await tapFirst(cdp, list, passes)) sent += 1;
    }
    await wait(sent > 0 ? 160 : 40);
    return sent;
  };
};

/** #43 Mole Pop: hit the moles that wear the seat's colour; now and then one of the other colour. */
export const molePop = (): Drive => {
  let passes = 0;
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    passes += 1;
    for (const seat of seatsFor(mode)) {
      const holes = await readAll(page, `[data-testid^='mole-hole-${seat}-']`);
      const standing = holes.filter((h) => h.data.mole !== "none" && h.data.hit !== "true");
      const mine = standing.filter((h) => h.data.mole === "mine");
      const rival = standing.filter((h) => h.data.mole === "rival");
      const list = passes % 8 === 5 && rival.length > 0 ? rival : mine;
      if (await tapFirst(cdp, list, passes)) sent += 1;
    }
    await wait(sent > 0 ? 90 : 30);
    return sent;
  };
};

/** #70 Gobble Gators: shoot the neck at a ball of the seat's colour in its half; every seventh tap takes a rival ball. */
export const gobbleGators = (): Drive => {
  let passes = 0;
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    passes += 1;
    for (const seat of seatsFor(mode)) {
      const balls = (await readAll(page, `[data-testid^='ball-${seat}-']`)).filter(
        (b) => b.data.half === "true" && b.data.claimed !== "true",
      );
      const mine = balls.filter((b) => b.data.mine === "true");
      const rival = balls.filter((b) => b.data.mine !== "true");
      const list = passes % 7 === 6 && rival.length > 0 ? rival : mine;
      if (await tapFirst(cdp, list, passes)) sent += 1;
    }
    await wait(sent > 0 ? 300 : 40);
    return sent;
  };
};

export type { SeatId };
