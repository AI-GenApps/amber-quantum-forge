import type { Drive } from "../batch-01/play";
import { readAll, seatsFor, tapSeat, wait } from "../batch-04/seat";
import type { SeatId } from "../helpers/index";
import { pollFor, tapSeatsTogether } from "./kit";

/**
 * #57 Timber Tap: read the next segment of the seat's own tree and chop from the safe side. The
 * second seat (friend match) walks into a branch on every ninth chop so the dizzy path runs.
 */
export const timberTap = (): Drive => {
  let chops = 0;
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (let round = 0; round < 6; round += 1) {
      for (const seat of seatsFor(mode)) {
        const root = (await readAll(page, `[data-testid='timber-${seat}']`))[0];
        if (!root) continue;
        if (root.data.ready !== "true") continue;
        const danger = (root.data.branches ?? "").split(",")[1] ?? "none";
        const safe = danger === "left" ? "right" : danger === "right" ? "left" : null;
        chops += 1;
        let side = safe ?? (chops % 2 === 0 ? "left" : "right");
        if (seat === "p2" && chops % 9 === 0 && safe !== null) side = danger;
        await tapSeat(page, cdp, seat, [side === "left" ? 0.25 : 0.75, 0.5], 25);
        sent += 1;
      }
    }
    return sent;
  };
};

/**
 * #59 Hammer Strike: strike when a seat's needle passes the centre line. The first seat is sharp
 * (within 5 degrees); the second seat, in a friend match, is loose (within 28 degrees).
 */
export const hammerStrike = (): Drive => {
  const tolerance: Record<SeatId, number> = { p1: 5, p2: 28 };
  return async ({ page, mode, cdp }) => {
    const targets = seatsFor(mode).map((seat) => ({ seat, tol: tolerance[seat] }));
    const seat = await pollFor(
      page,
      (list: { seat: string; tol: number }[]) => {
        for (const { seat: who, tol } of list) {
          const root = document.querySelector(`[data-testid='hammer-${who}']`);
          const needle = root?.querySelector("[data-testid='hammer-needle']");
          if (root?.getAttribute("data-phase") !== "swinging" || !needle) continue;
          if (needle.getAttribute("data-struck") === "true") continue;
          if (Math.abs(Number(needle.getAttribute("data-angle"))) <= tol) return who;
        }
        return null;
      },
      targets,
      4500,
    );
    if (seat !== "p1" && seat !== "p2") return 0;
    await tapSeat(page, cdp, seat, undefined, 25);
    // The strike freezes the needle, so the same swing is not read twice.
    await wait(60);
    return 1;
  };
};

/**
 * #61 Block Hop: drop when the sliding block is over the tower top. The first seat lines up within
 * 3 pt (a perfect drop); the second seat, in a friend match, within 34 pt (trims and misses).
 */
export const blockHop = (): Drive => {
  const tolerance: Record<SeatId, number> = { p1: 3, p2: 34 };
  return async ({ page, mode, cdp }) => {
    const targets = seatsFor(mode).map((seat) => ({ seat, tol: tolerance[seat] }));
    const seat = await pollFor(
      page,
      (list: { seat: string; tol: number }[]) => {
        for (const { seat: who, tol } of list) {
          const root = document.querySelector(`[data-testid='hop-${who}']`);
          if (root?.getAttribute("data-ready") !== "true") continue;
          const guide = root.querySelector(".bh__guide");
          // The guide line stands on the tower top; the stage is 440 wide, so its middle is 220.
          const top = guide ? Number(guide.getAttribute("x1")) - 220 : 0;
          if (Math.abs(Number(root.getAttribute("data-block-x")) - top) <= tol) return who;
        }
        return null;
      },
      targets,
      4000,
    );
    if (seat !== "p1" && seat !== "p2") return 0;
    await tapSeat(page, cdp, seat, undefined, 25);
    await wait(80);
    return 1;
  };
};

/** The seat's rod anchor on the 390 x 490 stage, where the line leaves the rod. */
const ROD = { x: 195, y: 478 } as const;

/**
 * #77 Reel Race: cast when the swinging aim points at the nearest fish, then mash the reel until the
 * fish is landed. A jellyfish may zap the line now and then; that path is part of the game.
 */
export const reelRace =
  (): Drive =>
  async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const phases = await Promise.all(
      seats.map(async (seat) => (await readAll(page, `[data-testid='reel-${seat}']`))[0]),
    );
    let sent = 0;
    for (const [index, seat] of seats.entries()) {
      const root = phases[index];
      if (!root) continue;
      if (root.data.phase === "reel") {
        const need = Number(root.data.need);
        const pulls = Number(root.data.pulls);
        for (let tap = 0; tap < Math.max(1, need - pulls); tap += 1) {
          await tapSeat(page, cdp, seat, undefined, 12);
          sent += 1;
          await wait(18);
        }
      }
    }
    const aimers = seats.filter((_, index) => phases[index]?.data.phase === "aim");
    if (aimers.length > 0) {
      const seat = await pollFor(
        page,
        (arg: { seats: string[]; rod: { x: number; y: number } }) => {
          for (const who of arg.seats) {
            const root = document.querySelector(`[data-testid='reel-${who}']`);
            const aim = root?.querySelector("[data-testid='reel-aim']");
            if (!root || !aim) continue;
            const angle = Number(aim.getAttribute("data-angle"));
            for (const fish of root.querySelectorAll("[data-testid='reel-fish']")) {
              const match = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/.exec(
                fish.getAttribute("transform") ?? "",
              );
              if (!match) continue;
              const dx = Number(match[1]) - arg.rod.x;
              const dy = arg.rod.y - Number(match[2]);
              const reach = Math.hypot(dx, dy);
              const size = fish.getAttribute("data-big") === "true" ? 26 : 16;
              if (reach > 0 && Math.abs(angle - Math.atan2(dx, dy)) <= (size * 0.8) / reach)
                return who;
            }
          }
          return null;
        },
        { seats: aimers, rod: ROD },
        2500,
      );
      if (seat === "p1" || seat === "p2") {
        await tapSeat(page, cdp, seat, undefined, 20);
        sent += 1;
      } else {
        // Nothing lined up in time: a blind cast keeps the line moving.
        await tapSeat(page, cdp, aimers[0] ?? "p1", undefined, 20);
        sent += 1;
      }
      await wait(120);
    } else if (sent === 0) {
      await wait(60);
    }
    return sent;
  };

/** How far in front of the runner a hazard of each kind triggers the jump, in points. */
const JUMP_AT = { boulder: 80, critter: 112 } as const;

/**
 * #93 Boulder Leap: jump as a boulder or critter comes within reach. The second seat (friend match)
 * jumps far too late for every fourth hazard and gets hit, so rounds end and the match moves on.
 */
export const stampede = (): Drive => {
  let hazards = 0;
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const late = seats.length > 1 && hazards % 4 === 3;
    const arg = { seats: [...seats], reach: { ...JUMP_AT }, late };
    const found = await pollFor(
      page,
      (a: { seats: string[]; reach: Record<string, number>; late: boolean }) => {
        const ready: string[] = [];
        for (const who of a.seats) {
          const root = document.querySelector(`[data-testid='stampede-${who}']`);
          const runner = document.querySelector(`[data-testid='stampede-runner-${who}']`);
          if (!root || runner?.getAttribute("data-air") === "true") continue;
          if (root.getAttribute("data-alive") !== "true") continue;
          for (const hazard of root.querySelectorAll("[data-testid='stampede-hazard']")) {
            const match = /translate\(\s*(-?[\d.]+)/.exec(hazard.getAttribute("transform") ?? "");
            if (!match) continue;
            const offset = Number(match[1]) - 180;
            const reach = a.reach[hazard.getAttribute("data-kind") ?? "boulder"] ?? 80;
            const inside = hazard.getAttribute("data-side") === "left" ? -offset : offset;
            const lead = who === "p2" && a.late ? reach * 0.1 : reach;
            if (inside <= lead && inside >= -4) ready.push(who);
          }
        }
        return ready.length > 0 ? [...new Set(ready)] : null;
      },
      arg,
      4000,
    );
    if (!found) return 0;
    const jumpers = found.filter((s): s is SeatId => s === "p1" || s === "p2");
    await tapSeatsTogether(page, cdp, jumpers);
    hazards += 1;
    // The jump takes 0.55 s plus the recovery; looking again sooner would only re-read this hazard.
    await wait(450);
    return jumpers.length;
  };
};
