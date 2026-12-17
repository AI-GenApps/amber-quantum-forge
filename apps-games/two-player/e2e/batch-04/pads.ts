import { errors, type Page } from "@playwright/test";
import type { Drive } from "../batch-01/play";
import { createTouchDevice, freshTouchId, type SeatId, seatPoint } from "../helpers/index";
import { mashSeat, readAll, seatsFor, tapSeat, wait } from "./seat";

/** Waits (frame by frame) for a condition in the page; false when it did not come in time. */
export const until = async (
  page: Page,
  check: (args: string[]) => boolean,
  args: string[],
  timeout: number,
): Promise<boolean> => {
  try {
    await page.waitForFunction(check, args, { polling: "raf", timeout });
    return true;
  } catch (error) {
    if (error instanceof errors.TimeoutError) return false;
    throw error;
  }
};

const other = (seat: SeatId): SeatId => (seat === "p1" ? "p2" : "p1");

/**
 * #34 Palm Slap: the attacker slaps, the defender dodges. A friend match plays safe dodges, plain
 * hits and an early dodge in turn; against the bot the bottom seat slaps at once as the attacker
 * and dodges when it sees the slap coming as the defender.
 */
export const palmSlap = (): Drive => {
  let exchanges = 0;
  return async ({ page, mode, cdp }) => {
    const roots = await readAll(page, "[data-testid='palm-p1'], [data-testid='palm-p2']");
    const live = roots.length === 2 && roots.every((r) => r.data.phase === "live");
    const roleOf = (seat: SeatId): string | undefined =>
      roots.find((r) => r.data.testid === `palm-${seat}`)?.data.role;
    if (!live) {
      await wait(40);
      return 0;
    }
    const attacker: SeatId = roleOf("p1") === "attacker" ? "p1" : "p2";
    const defender = other(attacker);
    const style = exchanges % 5;
    exchanges += 1;
    let sent = 0;
    if (mode === "bot") {
      if (attacker === "p1") {
        await tapSeat(page, cdp, "p1");
        sent += 1;
      } else {
        const seen = await until(
          page,
          () => {
            const hand = document.querySelector("[data-testid='palm-hand-rival-p1']");
            return Number(hand?.getAttribute("data-slap") ?? "0") > 0;
          },
          [],
          3500,
        );
        if (seen && style !== 2) {
          await tapSeat(page, cdp, "p1");
          sent += 1;
        }
      }
    } else if (style === 3) {
      // The defender dodges first; the slap follows inside the safe window.
      await tapSeat(page, cdp, defender);
      await wait(90);
      await tapSeat(page, cdp, attacker);
      sent += 2;
    } else if (style === 4) {
      // A flinch: the defender dodges and the attacker holds still.
      await tapSeat(page, cdp, defender);
      sent += 1;
    } else {
      await tapSeat(page, cdp, attacker);
      sent += 1;
      if (style !== 2) {
        await tapSeat(page, cdp, defender);
        sent += 1;
      }
    }
    const left = await until(
      page,
      () =>
        document.querySelector("[data-testid='palm-p1']")?.getAttribute("data-phase") !== "live",
      [],
      4500,
    );
    if (!left) await wait(100);
    return sent;
  };
};

/** #47 Gem Snatch: grab as the lid opens; the second seat bluffs once on a flicker. */
export const gemSnatch = (): Drive => {
  let cues = 0;
  let bluffed = false;
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const quick: SeatId = cues % 2 === 0 ? "p1" : (seats[1] ?? "p1");
    const slow = other(quick);
    if (!bluffed && cues === 1) {
      const flickered = await until(
        page,
        () =>
          document.querySelector("[data-testid='gem-p1']")?.getAttribute("data-flicker") === "true",
        [],
        2500,
      );
      if (flickered) {
        bluffed = true;
        await tapSeat(page, cdp, "p1");
        cues += 1;
        await wait(300);
        return 1;
      }
    }
    const open = await until(
      page,
      () => document.querySelector("[data-testid='gem-p1']")?.getAttribute("data-lid") === "open",
      [],
      7000,
    );
    if (!open) return 0;
    cues += 1;
    let sent = 0;
    await tapSeat(page, cdp, quick, undefined, 30);
    sent += 1;
    if (seats.includes(slow)) {
      await wait(60);
      await tapSeat(page, cdp, slow, undefined, 30);
      sent += 1;
    }
    await until(
      page,
      () => document.querySelector("[data-testid='gem-p1']")?.getAttribute("data-lid") === "closed",
      [],
      3000,
    );
    return sent;
  };
};

/** #110 Fruit Slash: slash when the medallion shows a fruit; every fourth decoy draws a false tap. */
export const fruitSlash = (): Drive => {
  let decoys = 0;
  let fruits = 0;
  return async ({ page, mode, cdp }) => {
    const icons = await readAll(page, "[data-testid='fruit-icon-p1']");
    const kind = icons[0]?.data.kind ?? "none";
    if (kind === "none") {
      await wait(25);
      return 0;
    }
    const seats = seatsFor(mode);
    if (kind === "fruit") {
      fruits += 1;
      const first = seats[fruits % seats.length] ?? "p1";
      await tapSeat(page, cdp, first, undefined, 30);
      if (seats.length > 1) await tapSeat(page, cdp, other(first), undefined, 30);
    } else {
      decoys += 1;
      if (decoys % 4 !== 0) {
        await wait(40);
        return 0;
      }
      await tapSeat(page, cdp, seats[decoys % seats.length] ?? "p1", undefined, 30);
    }
    await until(
      page,
      () =>
        document.querySelector("[data-testid='fruit-icon-p1']")?.getAttribute("data-kind") !==
        "fruit",
      [],
      1500,
    );
    return seats.length;
  };
};

/** #83 Hot Potato: the holder throws as the marker enters the green zone; every fifth throw is a fumble. */
export const hotPotato = (): Drive => {
  let tries = 0;
  return async ({ page, mode, cdp }) => {
    const holder = await page.evaluate(
      () => document.querySelector("[data-testid='hp-p1']")?.getAttribute("data-holder") ?? "none",
    );
    const seat = seatsFor(mode).find((s) => s === holder);
    if (!seat) {
      await wait(50);
      return 0;
    }
    tries += 1;
    const fumble = tries % 5 === 0;
    const at = await seatPoint(page, seat);
    const want = fumble ? "false" : "true";
    const ready = await until(
      page,
      ([root, flag]) => {
        const seatRoot = document.querySelector(`[data-testid='${root}']`);
        const bar = seatRoot?.querySelector("[data-testid='throw-bar']");
        return (
          bar?.getAttribute("data-state") === "own" &&
          bar.getAttribute("data-in-zone") === flag &&
          !seatRoot?.classList.contains("hp--locked")
        );
      },
      [`hp-${seat}`, want],
      3000,
    );
    if (!ready) return 0;
    const device = createTouchDevice(cdp);
    const id = freshTouchId();
    await device.down([{ ...at, id }]);
    await device.up([id]);
    await wait(120);
    return 1;
  };
};

/** #72 Sumo Tap: both seats mash; the faster one changes every few passes so bouts go to both. */
export const sumoTap = (): Drive => {
  let passes = 0;
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const strong: SeatId = Math.floor(passes / 6) % 2 === 0 ? "p1" : "p2";
    passes += 1;
    const gap = (seat: SeatId): number => (seat === strong ? 36 : 120);
    const next: Record<SeatId, number> = { p1: 0, p2: 0 };
    let sent = 0;
    const end = Date.now() + 600;
    const at = new Map<SeatId, { x: number; y: number }>();
    for (const seat of seats) at.set(seat, await seatPoint(page, seat));
    const device = createTouchDevice(cdp);
    while (Date.now() < end) {
      for (const seat of seats) {
        if (Date.now() < next[seat]) continue;
        const point = at.get(seat);
        if (!point) continue;
        const id = freshTouchId();
        await device.down([{ ...point, id }]);
        await device.up([id]);
        next[seat] = Date.now() + gap(seat);
        sent += 1;
      }
      await wait(6);
    }
    return sent;
  };
};

export { mashSeat };
