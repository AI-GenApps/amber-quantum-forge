import {
  AIM_TICKS,
  FLICK_SPEED,
  type FlickView,
  MIN_PULL,
} from "@web-games/two-player-core/games/27-flick-soccer";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  aimLine,
  discAt,
  flickLabel,
  frameFor,
  GRAB_RADIUS,
  pitchToPixel,
  pixelToPitch,
  powerStep,
  pullBetween,
  slideLength,
} from "./geometry";
import { game } from "./index";
import { statusText } from "./status";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
const BOX = { width: 390, height: 380 };
const FRAME = frameFor(BOX);
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const inSeat = (seat: Seat, id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;
const count = (seat: Seat, selector: string): number =>
  app?.host.querySelectorAll(`[data-seat='${seat}'] ${selector}`).length ?? 0;

/** happy-dom gives the zone no size, so the shell's half turn for the top seat is a plain negation. */
const client = (seat: Seat, point: { x: number; y: number }): { x: number; y: number } =>
  seat === "p1" ? point : { x: -point.x, y: -point.y };
const pointer = (seat: Seat, type: string, id: number, point: { x: number; y: number }): void => {
  const at = client(seat, point);
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: at.x,
      clientY: at.y,
    }),
  );
};

interface Spot {
  readonly x: number;
  readonly y: number;
}
const discs = (seat: Seat, side: "own" | "rival"): Spot[] =>
  [0, 1, 2, 3, 4].map((i) => {
    const el = inSeat(seat, `disc-${side}-${i}`);
    return { x: Number(el?.dataset.x), y: Number(el?.dataset.y) };
  });
const ball = (seat: Seat): Spot => ({
  x: Number(inSeat(seat, "ball")?.dataset.x),
  y: Number(inSeat(seat, "ball")?.dataset.y),
});
const onSeat = (spot: Spot): Spot => pitchToPixel(FRAME, spot);
const stage = (): string | undefined => q("fs-p1")?.dataset.stage;
const mover = (): Seat | null =>
  q("fs-p1")?.dataset.turn === "yours" ? "p1" : q("fs-p2")?.dataset.turn === "yours" ? "p2" : null;
const flicks = (seat: Seat): number => Number(q(`fs-${seat}`)?.dataset.flicks);

/** The own disc nearest the ball and the pull (pitch units) that flicks it at the ball. */
const aimAtBall = (seat: Seat, length = 26): { index: number; disc: Spot; pull: Spot } => {
  const target = ball(seat);
  const own = discs(seat, "own");
  let index = 0;
  own.forEach((disc, i) => {
    const best = own[index] as Spot;
    if (
      Math.hypot(disc.x - target.x, disc.y - target.y) <
      Math.hypot(best.x - target.x, best.y - target.y)
    )
      index = i;
  });
  const disc = own[index] as Spot;
  const d = Math.hypot(target.x - disc.x, target.y - disc.y);
  return {
    index,
    disc,
    pull: { x: (-(target.x - disc.x) / d) * length, y: (-(target.y - disc.y) / d) * length },
  };
};

const flick = (seat: Seat, disc: Spot, pull: Spot, id = 1): void => {
  const to = onSeat({ x: disc.x + pull.x, y: disc.y + pull.y });
  pointer(seat, "pointerdown", id, onSeat(disc));
  pointer(seat, "pointermove", id, to);
  pointer(seat, "pointerup", id, to);
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(27, "AS", {
    slug: "flick-soccer",
    name: "Flick Soccer",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "flick-soccer", mode, level, seed: 6 });
  await settle();
  await settle();
  for (let i = 0; i < 400 && q("match")?.dataset.phase !== "playing"; i += 1) {
    app.frames(1);
    if (i % 20 === 0) await settle();
  }
  app.frames(2);
  await settle();
  return app;
};

/** Runs frames until the stage is `want` (the page only updates after a settle). */
const until = async (harness: Harness, want: string, limit = 160): Promise<void> => {
  for (let i = 0; i < limit && stage() !== want; i += 1) {
    harness.frames(8);
    await settle();
  }
};

describe("Flick Soccer view: maths", () => {
  it("maps seat pixels to pitch units and back, and fits the pitch with room at the sides", () => {
    const at = { x: 140, y: 210 };
    const back = pitchToPixel(FRAME, pixelToPitch(FRAME, at));
    expect(back.x).toBeCloseTo(at.x, 6);
    expect(back.y).toBeCloseTo(at.y, 6);
    expect(FRAME.margin).toBeGreaterThan(60);
    const centre = pitchToPixel(FRAME, { x: 50, y: 90 });
    expect(centre.x).toBeCloseTo(BOX.width / 2, 5);
    expect(centre.y).toBeCloseTo(BOX.height / 2, 5);
  });

  it("grabs the nearest disc within reach and nothing farther", () => {
    const row = [
      { x: 20, y: 120 },
      { x: 34, y: 120 },
    ];
    expect(discAt(row, { x: 30, y: 120 })).toBe(1);
    expect(discAt(row, { x: 20 - GRAB_RADIUS + 0.1, y: 120 })).toBe(0);
    expect(discAt(row, { x: 60, y: 120 })).toBeNull();
    expect(GRAB_RADIUS).toBeGreaterThan(6 * 1.14);
    expect(pullBetween({ x: 10, y: 20 }, { x: 4, y: 35 })).toEqual({ dx: -6, dy: 15 });
  });

  it("shows a quarter of the slide as the aim line, away from the pull", () => {
    expect(slideLength(0)).toBe(0);
    expect(slideLength(FLICK_SPEED)).toBeGreaterThan(300);
    expect(slideLength(FLICK_SPEED)).toBeLessThan(360);
    const line = aimLine({ x: 50, y: 150 }, { dx: 0, dy: 40 });
    expect(line?.[1].x).toBeCloseTo(50, 6);
    expect(line?.[1].y).toBeLessThan(150 - slideLength(FLICK_SPEED) * 0.25 + 0.01);
    expect(aimLine({ x: 0, y: 0 }, { dx: 0, dy: 0 })).toBeNull();
    expect([powerStep(0.1), powerStep(0.5), powerStep(0.95)]).toEqual([0, 1, 2]);
  });

  it("words the flick counter and the status line", () => {
    const view = (patch: object): FlickView =>
      ({
        you: "p1",
        over: false,
        winner: null,
        scored: null,
        phase: "aim",
        myTurn: true,
        pull: null,
        flicks: { p1: 0, p2: 0 },
        ...patch,
      }) as FlickView;
    expect(flickLabel(view({}), "p1")).toBe("Flick 1/12");
    expect(flickLabel(view({ myTurn: false, flicks: { p1: 4, p2: 4 } }), "p1")).toBe("Flick 4/12");
    expect(flickLabel(view({ flicks: { p1: 13, p2: 13 } }), "p1")).toBe("Extra 2/4");
    expect(statusText(view({}), true, false, null)).toBe("Pull a disc back and let go");
    expect(statusText(view({}), true, false, "Pull the disc back further")).toBe(
      "Pull the disc back further",
    );
    expect(
      statusText(view({ pull: { disc: 0, dx: 0, dy: MIN_PULL - 1 } }), true, false, null),
    ).toBe("Pull back further");
    expect(statusText(view({ pull: { disc: 0, dx: 0, dy: 30 } }), true, false, null)).toBe(
      "Let go to flick",
    );
    expect(statusText(view({ myTurn: false }), true, false, null)).toBe("Blue is aiming");
    expect(statusText(view({ myTurn: false }), true, true, null)).toBe("Wait for the player");
    expect(statusText(view({}), true, true, null)).toBe("Bot is aiming");
    expect(statusText(view({ phase: "slide" }), true, false, null)).toBe("Everything is sliding");
    expect(statusText(view({ scored: "p1" }), true, false, null)).toBe("Goal for Red");
    expect(statusText(view({ scored: "p2" }), true, false, null)).toBe("Goal for Blue");
    expect(statusText(view({ over: true, winner: "p1" }), true, false, null)).toBe("Red wins");
    expect(statusText(view({ over: true, winner: "draw" }), true, false, null)).toBe("A draw");
    expect(statusText(view({}), false, false, null)).toBe("Get ready");
  });
});

describe("Flick Soccer view: vs Friend", () => {
  it("draws the whole pitch upright in both seats, each seat's goal at the bottom", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='fs-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    for (const seat of ["p1", "p2"] as const) {
      expect(count(seat, "[data-testid^='disc-']")).toBe(10);
      expect(discs(seat, "own").every((d) => d.y > 90)).toBe(true);
      expect(discs(seat, "rival").every((d) => d.y < 90)).toBe(true);
      expect(ball(seat)).toEqual({ x: 50, y: 90 });
      expect(count(seat, "[data-testid='goal-top']")).toBe(1);
      expect(count(seat, "[data-testid='goal-bottom']")).toBe(1);
    }
    // the two pictures are the same pitch half a turn apart
    const a = discs("p1", "own");
    const b = discs("p2", "rival");
    a.forEach((spot, i) => {
      expect(spot.x + (b[i] as Spot).x).toBeCloseTo(100, 1);
      expect(spot.y + (b[i] as Spot).y).toBeCloseTo(180, 1);
    });
    const first = mover() ?? "p1";
    const waiting = other(first);
    expect(count(first, ".fs-halo")).toBe(5);
    expect(count(waiting, ".fs-halo")).toBe(0);
    expect(count(waiting, ".fs-disc--dim")).toBe(5);
    expect(count(first, ".fs-disc--dim")).toBe(0);
    expect(inSeat(first, `fs-status-${first}`)?.textContent).toBe("Pull a disc back and let go");
    expect(inSeat(waiting, `fs-status-${waiting}`)?.textContent).toBe(
      `${first === "p1" ? "Red" : "Blue"} is aiming`,
    );
    expect(inSeat(first, `fs-count-${first}`)?.textContent).toBe("Flick 1/12");
    expect(inSeat(first, `fs-pips-mine-${first}`)?.children).toHaveLength(3);
  });

  it("stretches a band while pulling and flicks the disc the other way on lift", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const rest = other(first);
    const { index, disc, pull } = aimAtBall(first);
    const to = onSeat({ x: disc.x + pull.x, y: disc.y + pull.y });
    pointer(first, "pointerdown", 1, onSeat(disc));
    pointer(first, "pointermove", 1, to);
    harness.frames(2);
    await settle();
    const band = inSeat(first, "band");
    expect(band?.dataset.armed).toBe("true");
    expect(Number(band?.dataset.power)).toBeGreaterThan(0.3);
    expect(inSeat(first, "aim-line")).not.toBeNull();
    expect(inSeat(first, `fs-status-${first}`)?.textContent).toBe("Let go to flick");
    expect(count(first, ".fs-disc--held")).toBe(1);
    expect(inSeat(rest, "band")).toBeNull();
    pointer(first, "pointerup", 1, to);
    harness.frames(10);
    await settle();
    expect(stage()).toBe("slide");
    expect(inSeat(first, "band")).toBeNull();
    expect(inSeat(first, `fs-status-${first}`)?.textContent).toBe("Everything is sliding");
    expect(harness.audioPlayed).toContain("tap");
    const moved = discs(first, "own")[index] as Spot;
    expect(moved.y).toBeLessThan(disc.y - 3);
    // the rival sees the same disc moving the other way in its own picture
    const seen = discs(rest, "rival")[index] as Spot;
    expect(seen.y).toBeGreaterThan(180 - disc.y + 3 - 0.01);
    await until(harness, "aim");
    expect(mover()).toBe(rest);
    expect(flicks(first)).toBe(1);
    expect(flicks(rest)).toBe(0);
    expect(inSeat(first, `fs-count-${first}`)?.textContent).toBe("Flick 1/12");
    expect(inSeat(rest, `fs-count-${rest}`)?.textContent).toBe("Flick 1/12");
  });

  it("lets the second seat flick through its turned zone once the first has settled", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const rest = other(first);
    const one = aimAtBall(first);
    flick(first, one.disc, one.pull);
    harness.frames(2);
    await settle();
    await until(harness, "aim");
    expect(mover()).toBe(rest);
    const two = aimAtBall(rest);
    const before = discs(rest, "own")[two.index] as Spot;
    flick(rest, two.disc, two.pull, 7);
    harness.frames(10);
    await settle();
    expect(stage()).toBe("slide");
    const after = discs(rest, "own")[two.index] as Spot;
    // the disc flies toward the ball, whichever way that is for this seat
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(3);
    expect(flicks(rest)).toBe(1);
  });

  it("ignores the waiting seat, a rival disc, bare grass and a second finger", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const rest = other(first);
    const own = aimAtBall(first);
    const theirs = aimAtBall(rest);
    pointer(rest, "pointerdown", 1, onSeat(theirs.disc));
    pointer(rest, "pointermove", 1, onSeat({ x: theirs.disc.x, y: theirs.disc.y + 30 }));
    harness.frames(1);
    await settle();
    expect(inSeat(rest, "band")).toBeNull();
    expect(inSeat(first, "band")).toBeNull();
    pointer(rest, "pointerup", 1, onSeat(theirs.disc));
    const rival = discs(first, "rival")[0] as Spot;
    pointer(first, "pointerdown", 2, onSeat(rival));
    pointer(first, "pointermove", 2, onSeat({ x: rival.x, y: rival.y - 30 }));
    harness.frames(1);
    await settle();
    expect(inSeat(first, "band")).toBeNull();
    pointer(first, "pointerup", 2, onSeat(rival));
    pointer(first, "pointerdown", 3, onSeat({ x: 4, y: 100 }));
    pointer(first, "pointermove", 3, onSeat({ x: 4, y: 130 }));
    harness.frames(1);
    await settle();
    expect(inSeat(first, "band")).toBeNull();
    pointer(first, "pointerup", 3, onSeat({ x: 4, y: 100 }));
    pointer(first, "pointerdown", 4, onSeat(own.disc));
    pointer(first, "pointerdown", 5, onSeat(own.disc));
    pointer(first, "pointermove", 5, onSeat({ x: own.disc.x, y: own.disc.y + 40 }));
    harness.frames(1);
    await settle();
    expect(inSeat(first, "band")?.dataset.power).toBe("0.00");
    pointer(first, "pointerup", 5, onSeat(own.disc));
    pointer(first, "pointerup", 4, onSeat(own.disc));
    harness.frames(1);
    await settle();
    expect(stage()).toBe("aim");
    expect(mover()).toBe(first);
  });

  it("cancels a pull shorter than the least that counts and says so, then accepts a real one", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const { disc } = aimAtBall(first);
    flick(first, disc, { x: 0, y: MIN_PULL - 4 });
    harness.frames(2);
    await settle();
    expect(stage()).toBe("aim");
    expect(inSeat(first, "band")).toBeNull();
    expect(inSeat(first, `fs-status-${first}`)?.textContent).toBe("Pull the disc back further");
    const again = aimAtBall(first);
    flick(first, again.disc, again.pull, 2);
    harness.frames(2);
    await settle();
    expect(stage()).toBe("slide");
  });

  it("runs the aim clock down for the seat to move only", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const before = Number(inSeat(first, `fs-clock-${first}`)?.dataset.fill);
    expect(before).toBeGreaterThan(0.9);
    harness.frames(AIM_TICKS / 4);
    await settle();
    expect(Number(inSeat(first, `fs-clock-${first}`)?.dataset.fill)).toBeLessThan(before - 0.2);
    expect(Number(inSeat(other(first), `fs-clock-${other(first)}`)?.dataset.fill)).toBe(0);
  });
});

describe("Flick Soccer view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("leaves the top seat to a level %i bot that flicks", async (level) => {
    const harness = await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    pointer("p2", "pointerdown", 9, onSeat({ x: 50, y: 150 }));
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    if (mover() === "p1") {
      const { disc, pull } = aimAtBall("p1");
      flick("p1", disc, pull);
      harness.frames(2);
      await settle();
    }
    for (let i = 0; i < 300 && flicks("p2") === 0; i += 1) {
      harness.frames(12);
      await settle();
    }
    expect(flicks("p2")).toBe(1);
    expect(inSeat("p2", "fs-status-p2")?.textContent).toMatch(/aiming|sliding|Settled|Goal/);
    await until(harness, "aim");
    expect(inSeat("p2", "band")).toBeNull();
  });

  it("shows the bot's wait to the player and lets the human flick again afterwards", async () => {
    const harness = await play("bot", 2);
    for (let i = 0; i < 120 && mover() !== "p1"; i += 1) {
      harness.frames(12);
      await settle();
    }
    expect(mover()).toBe("p1");
    expect(inSeat("p2", "fs-status-p2")?.textContent).toBe("Wait for the player");
    const { disc, pull } = aimAtBall("p1");
    flick("p1", disc, pull);
    harness.frames(10);
    await settle();
    expect(stage()).toBe("slide");
  });
});

describe("Flick Soccer view: reduced motion", () => {
  it("keeps the same pitch but stops the halo turning and the ball spinning", async () => {
    const harness = await play("friend", null, true);
    expect(q("fs-p1")?.dataset.reduced).toBe("true");
    const first = mover() ?? "p1";
    expect(count(first, ".fs-halo")).toBe(5);
    expect(count(first, ".fs-halo--spin")).toBe(0);
    const { disc, pull } = aimAtBall(first);
    flick(first, disc, pull);
    harness.frames(20);
    await settle();
    const turn = inSeat(first, "ball")?.querySelector("g")?.getAttribute("transform");
    expect(turn).toBe("rotate(0.0)");
  });

  it("turns the halo and the ball when motion is allowed", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    expect(count(first, ".fs-halo--spin")).toBe(5);
    const { disc, pull } = aimAtBall(first);
    flick(first, disc, pull);
    harness.frames(20);
    await settle();
    const turn = inSeat(first, "ball")?.querySelector("g")?.getAttribute("transform");
    expect(turn).not.toBe("rotate(0.0)");
  });
});
