import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import type { SeatId, SeatSpot } from "../helpers/index";
import { PASS_MS, pollFor, tapSeatsTogether, tapSpots, wait } from "./kit";

const POLL_MS = 400;

interface KnifeArg {
  seats: string[];
  loose: string[];
}

/** Runs in the page: the seats whose next blade would land in free wood (or that throw blindly). */
const knifeReady = (arg: KnifeArg): string[] | null => {
  const ready: string[] = [];
  const gap = (a: number, b: number): number => {
    const d = Math.abs(((((a - b) % 360) + 540) % 360) - 180);
    return d;
  };
  for (const seat of arg.seats) {
    const next = document.querySelector(`[data-testid='next-blade-${seat}']`);
    if (next?.getAttribute("data-armed") !== "true") continue;
    if (arg.loose.includes(seat)) {
      ready.push(seat);
      continue;
    }
    const log = document.querySelector(`[data-testid='log-${seat}']`);
    if (!log) continue;
    const angle = Number(log.getAttribute("data-angle"));
    const omega = Number(log.getAttribute("data-omega"));
    const facing = seat === "p1" ? 270 : 90;
    // 0.12 s of flight plus a little for the touch to arrive.
    const landing = (((facing - (angle + omega * 0.15)) % 360) + 360) % 360;
    let clear = true;
    for (const blade of document.querySelectorAll(`[data-testid^='blade-${seat}-']`)) {
      if (gap(Number(blade.getAttribute("data-at")), landing) < 25) clear = false;
    }
    if (clear) ready.push(seat);
  }
  return ready.length > 0 ? ready : null;
};

/**
 * #30 Knife Toss: throw when the spot facing the seat, one flight ahead, is clear of every blade
 * in the log. The second seat of a friend match throws as fast as the cooldown allows and clashes.
 */
export const knifeToss =
  (): Drive =>
  async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const loose = mode === "friend" ? ["p2"] : [];
    let sent = 0;
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      const ready = await pollFor(page, knifeReady, { seats: [...seats], loose }, POLL_MS);
      if (!ready) continue;
      await tapSeatsTogether(page, cdp, ready as SeatId[], undefined, 25);
      sent += ready.length;
    }
    return sent;
  };

interface BeatArg {
  seats: string[];
  lead: Record<string, number>;
  done: string[];
}

interface Due {
  seat: string;
  lane: number;
  id: string;
}

/** Runs in the page: notes whose time to hit has run down to this seat's lead, not tapped yet. */
const beatDue = (arg: BeatArg): Due[] | null => {
  const due: Due[] = [];
  for (const seat of arg.seats) {
    for (const note of document.querySelectorAll(`[data-testid^='beat-note-${seat}-']`)) {
      const id = note.getAttribute("data-testid") ?? "";
      if (arg.done.includes(id)) continue;
      if (Number(note.getAttribute("data-eta")) <= (arg.lead[seat] ?? 3)) {
        due.push({ seat, lane: Number(note.getAttribute("data-lane")), id });
      }
    }
  }
  return due.length > 0 ? due : null;
};

const PAD_LEFT: SeatSpot = [0.25, 0.85];
const PAD_RIGHT: SeatSpot = [0.75, 0.85];

/** Accepted Perfect or Good hits the first seat of the current Beat Match run made (see the probe). */
export const beatHits = { count: 0 };

/** The judgement word each seat shows now ("perfect", "good", "early", "late", "miss", "wrong"). */
const beatWords = (seats: string[]): Record<string, string | null> => {
  const words: Record<string, string | null> = {};
  for (const seat of seats) {
    const cls = document.querySelector(`[data-testid='beat-word-${seat}']`)?.getAttribute("class");
    words[seat] = /bm__word--(\w+)/.exec(cls ?? "")?.[1] ?? null;
  }
  return words;
};

/** A tap that comes later than this many steps ahead of a note could land on the wrong beat. */
const MAX_LEAD = 14;
/** Wall time for a tap's verdict to reach the page before the driver reads it. */
const VERDICT_MS = 90;

/**
 * #109 Beat Match: tap each note's pad as its time runs out, both pads in one touch when a double
 * note arrives. How many steps ahead a tap has to start depends on how loaded the machine is (the
 * touch takes a few frames to arrive), so the first seat learns it from the judgement word of its
 * last tap: Late moves the lead up, Early moves it down. The second seat of a friend match taps 7
 * steps early on purpose, which the judge counts as Good or Early.
 */
export const beatMatch = (): Drive => {
  const done = new Set<string>();
  const lead: Record<string, number> = { p1: 4, p2: 7 };
  beatHits.count = 0;
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    let sent = 0;
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      const due = await pollFor(
        page,
        beatDue,
        { seats: [...seats], lead, done: [...done] },
        POLL_MS,
      );
      if (!due) continue;
      for (const note of due) done.add(note.id);
      await tapSpots(
        page,
        cdp,
        due.map((note) => ({
          seat: note.seat as SeatId,
          at: note.lane === 0 ? PAD_LEFT : PAD_RIGHT,
        })),
        25,
      );
      sent += due.length;
      await wait(VERDICT_MS);
      const words = await page.evaluate(beatWords, [...seats]);
      if (!due.some((note) => note.seat === "p1")) continue;
      const word = words.p1;
      if (word === "perfect" || word === "good") beatHits.count += 1;
      else if (word === "late" || word === "miss") lead.p1 = Math.min(MAX_LEAD, (lead.p1 ?? 4) + 2);
      else if (word === "early") lead.p1 = Math.max(1, (lead.p1 ?? 4) - 1);
    }
    return sent;
  };
};

interface FlipArg {
  seats: string[];
  /** Flip when a zone on the runner's wall is this close (points ahead of its front). */
  reach: number;
}

/** Runs in the page: seats whose runner is on the ground with a zone about to arrive on its wall. */
const flipDue = (arg: FlipArg): string[] | null => {
  const due: string[] = [];
  for (const seat of arg.seats) {
    const runner = document.querySelector(`[data-testid='flip-runner-${seat}']`);
    if (!runner) continue;
    if (runner.getAttribute("data-alive") !== "true") continue;
    if (Number(runner.getAttribute("data-air")) > 0) continue;
    const wall = runner.getAttribute("data-wall");
    for (const zone of document.querySelectorAll(`[data-testid^='flip-zone-${seat}-']`)) {
      const ahead = Number(zone.getAttribute("data-ahead"));
      if (zone.getAttribute("data-wall") === wall && ahead > 0 && ahead <= arg.reach) {
        due.push(seat);
        break;
      }
    }
  }
  return due.length > 0 ? due : null;
};

/** The flip crosses in 0.18 s at 240 to 300 points a second: 62 points ahead leaves a frame spare. */
const FLIP_REACH = 62;
const BLIND_FLIP_MS = 700;

/**
 * #21 Flip Runner: flip to the other wall when a gap or spike strip on the runner's wall is about
 * to arrive. The second seat of a friend match flips on a fixed beat and runs into a zone.
 */
export const flipRunner = (): Drive => {
  let blindAt = 0;
  return async ({ page, mode, cdp }) => {
    const sentBy = new Map<string, number>();
    const seats = seatsFor(mode).filter((seat) => !(seat === "p2" && mode === "friend"));
    let sent = 0;
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      if (mode === "friend" && Date.now() - blindAt > BLIND_FLIP_MS) {
        blindAt = Date.now();
        await tapSeatsTogether(page, cdp, ["p2"], undefined, 25);
        sent += 1;
      }
      const due = await pollFor(page, flipDue, { seats: [...seats], reach: FLIP_REACH }, 60);
      if (!due) continue;
      const fresh = due.filter((seat) => Date.now() - (sentBy.get(seat) ?? 0) > 260);
      if (fresh.length === 0) continue;
      for (const seat of fresh) sentBy.set(seat, Date.now());
      await tapSeatsTogether(page, cdp, fresh as SeatId[], undefined, 25);
      sent += fresh.length;
    }
    return sent;
  };
};

interface ShotArg {
  seats: string[];
  /** Where each seat locked its sideways line, null while it has not. */
  locked: Record<string, number | null>;
  skip: string[];
}

interface ShotDue {
  seat: string;
  stage: number;
  marker: number;
}

/**
 * Runs in the page: seats whose sweeping line is over a board. Stage 1 wants the line over any
 * board sideways; stage 2 wants the height line level with a board under the locked sideways line.
 */
const shotDue = (arg: ShotArg): ShotDue[] | null => {
  const due: ShotDue[] = [];
  for (const seat of arg.seats) {
    if (arg.skip.includes(seat)) continue;
    const root = document.querySelector(`[data-testid='shot-${seat}']`);
    if (!root || root.getAttribute("data-recovering") === "true") continue;
    if (root.getAttribute("data-state") !== "open") continue;
    const stage = Number(root.getAttribute("data-stage"));
    const marker = Number(root.getAttribute("data-marker"));
    const boards = [...document.querySelectorAll(`[data-testid^='board-${seat}-']`)].map((el) => ({
      x: Number(el.getAttribute("data-x")),
      height: Number(el.getAttribute("data-height")),
      radius: Number(el.getAttribute("data-radius")),
    }));
    const lockedX = arg.locked[seat];
    const hit =
      stage === 1
        ? boards.some((board) => Math.abs(board.x - marker) <= 9)
        : lockedX == null ||
          boards.some(
            (board) =>
              Math.abs(board.x - lockedX) <= board.radius - 6 &&
              Math.abs(board.height - marker) <= 9,
          );
    if (hit) due.push({ seat, stage, marker });
  }
  return due.length > 0 ? due : null;
};

const SHOT_GAP_MS = 220;
const BLIND_SHOT_MS = 520;

/**
 * #20 Quick Shot: lock the sideways line when it crosses a board, then the height when it crosses
 * that board's row. The second seat of a friend match taps on a fixed beat, whatever the line shows.
 */
export const quickShot = (): Drive => {
  const locked: Record<string, number | null> = { p1: null, p2: null };
  const lastTap = new Map<string, number>();
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode).filter((seat) => !(seat === "p2" && mode === "friend"));
    let sent = 0;
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      if (mode === "friend" && Date.now() - (lastTap.get("blind") ?? 0) > BLIND_SHOT_MS) {
        lastTap.set("blind", Date.now());
        await tapSeatsTogether(page, cdp, ["p2"], undefined, 25);
        sent += 1;
      }
      const skip = [...lastTap].filter(([, at]) => Date.now() - at < SHOT_GAP_MS).map(([s]) => s);
      const due = await pollFor(page, shotDue, { seats: [...seats], locked, skip }, 60);
      if (!due) continue;
      for (const item of due) {
        lastTap.set(item.seat, Date.now());
        locked[item.seat] = item.stage === 1 ? item.marker : null;
      }
      await tapSeatsTogether(
        page,
        cdp,
        due.map((d) => d.seat as SeatId),
        undefined,
        25,
      );
      sent += due.length;
    }
    return sent;
  };
};
