import { createRng } from "@web-games/kit";
import {
  type BladeAction,
  type BladeTossView,
  core as bladeTossCore,
  GUARD_HALF,
  HAND_MAX,
  HAND_MIN,
  LENGTH,
  THROW_MIN_SWIPE,
  TIME_LIMIT,
  view as viewOf,
} from "@web-games/two-player-core/games/113-blade-toss";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { BladeSeat } from "./BladeSeat";
import { frameFor, handFraction, toField, toPixel, VISIBLE_UNITS } from "./frame";
import { game } from "./index";
import {
  createBladeSink,
  FORWARD_SHARE,
  isThrow,
  MAX_SWIPE,
  MIN_INTERVAL_MS,
  ringFill,
  SWIPE_WINDOW_MS,
  swipeOf,
} from "./swipe";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const SEAT_BOX = { width: 390, height: 380 };
const FRAME = frameFor(SEAT_BOX);
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const inSeat = (seat: Seat, id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;
const all = (seat: Seat, selector: string): HTMLElement[] => [
  ...(app?.host.querySelectorAll<HTMLElement>(`[data-seat='${seat}'] ${selector}`) ?? []),
];

/** A point of the seat's frame as the jsdom client position (the zone has no size: seat 2 is negated). */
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
/** A field point (seat frame) as a pixel of the seat. */
const px = (x: number, y: number) => toPixel(FRAME, { x, y });

const handX = (seat: Seat): number => Number(inSeat(seat, `hand-own-${seat}`)?.dataset.x);
const mode = (seat: Seat): string | undefined => inSeat(seat, `blade-own-${seat}`)?.dataset.mode;
const points = (seat: Seat): number =>
  Number(inSeat(seat, `points-${seat}-${seat}`)?.dataset.points);
const ready = (seat: Seat): boolean => q(`blade-${seat}`)?.dataset.ready === "true";

const play = async (
  gameMode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(113, "RP", {
    slug: "blade-toss",
    name: "Blade Toss",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "blade-toss", mode: gameMode, level, seed: 6 });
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

const run = async (harness: Harness, frames: number): Promise<void> => {
  harness.frames(frames);
  await settle();
};

/** A fast swipe from the hand toward a field point, ending a quarter of the way there. */
const swipeTo = (seat: Seat, target: { x: number; y: number }, id = 1): void => {
  const from = { x: handX(seat), y: LENGTH - 14 };
  const start = px(from.x, from.y);
  const end = px(from.x + (target.x - from.x) * 0.25, from.y + (target.y - from.y) * 0.25);
  pointer(seat, "pointerdown", id, start);
  pointer(seat, "pointermove", id, end);
  pointer(seat, "pointerup", id, end);
};
/** Where a seat's own throw lands on the rival's end: the centre of one of their targets (a bull). */
const BULL = { x: 16, y: 16 };

describe("Blade Toss view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(bladeTossCore);
    expect(game.Seat).toBe(BladeSeat);
  });

  it("frames the seat's half and maps pixels to field units and back", () => {
    expect(FRAME.scale).toBeCloseTo(Math.min(390 / 100, 380 / VISIBLE_UNITS), 9);
    const at = { x: 120, y: 200 };
    const back = toPixel(FRAME, toField(FRAME, at));
    expect(back.x).toBeCloseTo(at.x, 6);
    expect(back.y).toBeCloseTo(at.y, 6);
    // the seat's own end is at the bottom edge of its region
    expect(toPixel(FRAME, { x: 50, y: LENGTH }).y).toBeCloseTo(380, 6);
    expect(handFraction(FRAME, px(HAND_MIN, 170))).toBeCloseTo(0, 6);
    expect(handFraction(FRAME, px(HAND_MAX, 170))).toBeCloseTo(1, 6);
    expect(handFraction(FRAME, { x: -500, y: 10 })).toBe(0);
    expect(handFraction(FRAME, { x: 5000, y: 10 })).toBe(1);
  });

  it("reads a swipe from the last stretch of the finger's path only", () => {
    const at = (x: number, y: number, time: number) => ({ point: { x, y }, time });
    expect(swipeOf([])).toBeNull();
    expect(swipeOf([at(0, 0, 0)])).toBeNull();
    const fast = swipeOf([at(100, 300, 0), at(100, 240, 100)]);
    expect(fast?.speed).toBeCloseTo(600, 6);
    expect(isThrow(fast)).toBe(true);
    // an old stretch outside the window does not count: the finger rested before it lifted
    expect(
      swipeOf([at(100, 300, 0), at(100, 100, 50), at(100, 100, 400), at(100, 99, 450)])?.speed,
    ).toBeLessThan(THROW_MIN_SWIPE);
    expect(swipeOf([at(100, 300, 0), at(100, 100, 50), at(100, 100, 400)])).toBeNull();
    // two events in one frame are read as at least a few milliseconds apart
    expect(swipeOf([at(0, 40, 5), at(0, 0, 5)])?.speed).toBeCloseTo(
      40 / (MIN_INTERVAL_MS / 1000),
      6,
    );
    expect(swipeOf([at(0, 400, 5), at(0, 0, 5)])?.speed).toBe(MAX_SWIPE);
    expect(SWIPE_WINDOW_MS).toBeGreaterThan(MIN_INTERVAL_MS);
  });

  it("counts only a fast swipe aimed toward the rival as a throw, and fills the ring as it speeds up", () => {
    const at = (x: number, y: number, time: number) => ({ point: { x, y }, time });
    const slow = swipeOf([at(100, 300, 0), at(100, 280, 100)]);
    expect(isThrow(slow)).toBe(false);
    expect(ringFill(slow)).toBeCloseTo(200 / THROW_MIN_SWIPE, 6);
    expect(ringFill(swipeOf([at(0, 300, 0), at(0, 200, 100)]))).toBe(1);
    expect(ringFill(null)).toBe(0);
    // sideways, backward and slanted past 60 degrees are the guard moving, not a throw
    expect(isThrow(swipeOf([at(0, 0, 0), at(200, 0, 100)]))).toBe(false);
    expect(isThrow(swipeOf([at(0, 0, 0), at(0, 200, 100)]))).toBe(false);
    expect(isThrow(swipeOf([at(0, 0, 0), at(180, -90, 100)]))).toBe(false);
    expect(isThrow(swipeOf([at(0, 0, 0), at(100, -190, 100)]))).toBe(true);
    expect(FORWARD_SHARE).toBe(0.5);
  });
});

describe("Blade Toss view: the swipe sink", () => {
  const make = (opts: { live?: boolean; ready?: boolean } = {}) => {
    const sent: BladeAction[] = [];
    const rings: number[] = [];
    const sink = createBladeSink({
      fraction: (p) => p.x / 100,
      live: () => opts.live ?? true,
      ready: () => opts.ready ?? true,
      submit: (a) => sent.push(a) > 0,
      onRing: (f) => rings.push(f),
    });
    return { sink, sent, rings };
  };
  const throws = (sent: BladeAction[]): BladeAction[] => sent.filter((a) => a.type === "throw");

  it("moves the hand to the finger and throws on a quick forward lift", () => {
    const { sink, sent, rings } = make();
    sink.down(1, { x: 50, y: 300 }, 0);
    sink.move(1, { x: 50, y: 270 }, 40);
    sink.up(1, { x: 50, y: 230 }, 80);
    expect(sent[0]).toEqual({ type: "move", x: 0.5 });
    const thrown = throws(sent)[0];
    expect(thrown).toMatchObject({ type: "throw", dx: 0, dy: -70 });
    expect((thrown as { speed: number }).speed).toBeCloseTo(875, 6);
    expect(Math.max(...rings)).toBe(1);
    expect(rings[rings.length - 1]).toBe(0);
  });

  it("only places the hand on a slow lift, a rest before the lift or a sideways sweep", () => {
    const slow = make();
    slow.sink.down(1, { x: 50, y: 300 }, 0);
    slow.sink.up(1, { x: 50, y: 290 }, 100);
    expect(throws(slow.sent)).toHaveLength(0);
    const rest = make();
    rest.sink.down(1, { x: 50, y: 300 }, 0);
    rest.sink.move(1, { x: 50, y: 200 }, 30);
    rest.sink.up(1, { x: 50, y: 200 }, 400);
    expect(throws(rest.sent)).toHaveLength(0);
    const side = make();
    side.sink.down(1, { x: 20, y: 300 }, 0);
    side.sink.up(1, { x: 90, y: 300 }, 60);
    expect(throws(side.sent)).toHaveLength(0);
    expect(side.sent[side.sent.length - 1]).toEqual({ type: "move", x: 0.9 });
  });

  it("does not throw when the blade is away, ignores a second finger and stops on cancel", () => {
    const away = make({ ready: false });
    away.sink.down(1, { x: 50, y: 300 }, 0);
    away.sink.up(1, { x: 50, y: 200 }, 40);
    expect(throws(away.sent)).toHaveLength(0);
    expect(away.sent.some((a) => a.type === "move")).toBe(true);
    const two = make();
    two.sink.down(1, { x: 50, y: 300 }, 0);
    two.sink.down(2, { x: 10, y: 300 }, 5);
    two.sink.move(2, { x: 10, y: 100 }, 20);
    two.sink.up(2, { x: 10, y: 100 }, 30);
    expect(two.sent).toEqual([{ type: "move", x: 0.5 }]);
    two.sink.cancel(1);
    two.sink.up(1, { x: 50, y: 100 }, 60);
    expect(throws(two.sent)).toHaveLength(0);
    const idle = make({ live: false });
    idle.sink.down(1, { x: 50, y: 300 }, 0);
    idle.sink.up(1, { x: 50, y: 200 }, 40);
    expect(idle.sent).toHaveLength(0);
  });
});

describe("Blade Toss view: vs Friend", () => {
  it("draws the field in each seat, own targets and hand at the seat's end, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='blade-p2']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='blade-p1']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      const rival = seat === "p1" ? "p2" : "p1";
      expect(all(seat, `[data-testid='target-${seat}']`)).toHaveLength(2);
      expect(all(seat, `[data-testid='target-${rival}']`)).toHaveLength(2);
      // in its own frame each seat holds the bottom end and the rival the top
      expect(Number(inSeat(seat, `hand-own-${seat}`)?.dataset.x)).toBeCloseTo(50, 1);
      const ownTargets = all(seat, `[data-testid='target-${seat}']`);
      expect(ownTargets.every((t) => Number(t.dataset.y) > LENGTH / 2)).toBe(true);
      const theirs = all(seat, `[data-testid='target-${rival}']`);
      expect(theirs.every((t) => Number(t.dataset.y) < LENGTH / 2)).toBe(true);
      const guard = inSeat(seat, `hand-own-${seat}-guard`);
      expect(Number(guard?.dataset.x2) - Number(guard?.dataset.x1)).toBeCloseTo(2 * GUARD_HALF, 1);
      expect(inSeat(seat, `points-${seat}-${seat}`)?.textContent).toContain("/ 5");
      expect(points(seat)).toBe(0);
      expect(ready(seat)).toBe(true);
      expect(inSeat(seat, `status-${seat}`)?.textContent).toBe("Slide to guard, swipe up to throw");
    }
  });

  it("moves the hand and guard to the finger, in both seats, at the hand's top speed", async () => {
    const harness = await play("friend");
    pointer("p1", "pointerdown", 1, px(20, 120));
    pointer("p2", "pointerdown", 7, px(80, 120));
    await run(harness, 2);
    // the hand follows the finger at up to 140 units a second, not at once
    expect(handX("p1")).toBeLessThan(50);
    expect(handX("p1")).toBeGreaterThan(40);
    await run(harness, 40);
    expect(handX("p1")).toBeCloseTo(HAND_MIN + (20 - HAND_MIN), 0);
    expect(handX("p2")).toBeCloseTo(80, 0);
    const guard = inSeat("p1", "hand-own-p1-guard");
    expect((Number(guard?.dataset.x1) + Number(guard?.dataset.x2)) / 2).toBeCloseTo(handX("p1"), 0);
    // both fingers work at once: each seat's own hand moved, the other's view of it agrees (turned)
    const seenAcross = Number(inSeat("p2", "hand-rival-p2")?.dataset.x);
    expect(seenAcross).toBeCloseTo(100 - handX("p1"), 0);
    pointer("p1", "pointerup", 1, px(20, 120));
    pointer("p2", "pointerup", 7, px(80, 120));
  });

  it("shows the speed ring filling while a finger swipes and clears it when the finger lifts", async () => {
    const harness = await play("friend");
    expect(inSeat("p1", "hand-own-p1-ring")?.dataset.fill).toBe("0.00");
    pointer("p1", "pointerdown", 1, px(50, 170));
    pointer("p1", "pointermove", 1, px(50, 120));
    await run(harness, 1);
    expect(inSeat("p1", "hand-own-p1-ring")?.dataset.fill).toBe("1.00");
    pointer("p1", "pointercancel", 1, px(50, 120));
    await run(harness, 1);
    expect(inSeat("p1", "hand-own-p1-ring")?.dataset.fill).toBe("0.00");
  });

  it("throws a blade on a quick swipe up, which leaves the hand without a guard until it returns", async () => {
    const harness = await play("friend");
    swipeTo("p1", BULL);
    await run(harness, 2);
    expect(mode("p1")).toBe("flight");
    expect(ready("p1")).toBe(false);
    expect(inSeat("p1", "hand-own-p1")?.dataset.armed).toBe("false");
    expect(inSeat("p1", "hand-own-p1-guard")).toBeNull();
    expect(inSeat("p1", "status-p1")?.textContent).toBe("Blade away");
    expect(harness.audioPlayed).toContain("tap");
    // the blade is the same blade in the other seat's picture, turned
    expect(inSeat("p2", "blade-rival-p2")?.dataset.mode).toBe("flight");
    // a second swipe while the blade is away throws nothing more
    const before = inSeat("p1", "blade-own-p1")?.dataset.y;
    swipeTo("p1", BULL, 2);
    await run(harness, 1);
    expect(Number(inSeat("p1", "blade-own-p1")?.dataset.y)).toBeLessThan(Number(before));
  });

  it("scores a bull for the thrower, sticks the blade, then hands it back sooner after a hit", async () => {
    const harness = await play("friend");
    swipeTo("p1", BULL);
    await run(harness, 2);
    for (let i = 0; i < 40 && mode("p1") === "flight"; i += 1) await run(harness, 4);
    expect(mode("p1")).toBe("stuck");
    expect(points("p1")).toBe(2);
    expect(Number(inSeat("p2", "points-p1-p2")?.dataset.points)).toBe(2);
    expect(inSeat("p1", "points-p1-p1")?.dataset.points).toBe("2");
    expect(inSeat("p1", "status-p1")?.textContent).toBe("Reloading");
    expect(harness.audioPlayed).toContain("score");
    expect(all("p1", ".bt-blade--wobble")).toHaveLength(1);
    expect(Number(inSeat("p1", "hand-own-p1-ring")?.dataset.fill)).toBeGreaterThanOrEqual(0);
    await run(harness, 50);
    expect(mode("p1")).toBeUndefined();
    expect(ready("p1")).toBe(true);
    expect(inSeat("p1", "hand-own-p1-guard")).not.toBeNull();
  });

  it("parries a blade with the guard: it drops and no point is scored", async () => {
    const harness = await play("friend");
    swipeTo("p1", { x: 50, y: 0 });
    await run(harness, 2);
    for (let i = 0; i < 40 && mode("p1") === "flight"; i += 1) await run(harness, 4);
    expect(mode("p1")).toBe("dropped");
    expect(points("p1")).toBe(0);
    expect(harness.audioPlayed).toContain("hit");
    expect(all("p1", ".bt-blade--dropped")).toHaveLength(1);
    // dropped blades do not wobble, and the blade comes back after about a second
    expect(all("p1", ".bt-blade--wobble")).toHaveLength(0);
    await run(harness, 80);
    expect(ready("p1")).toBe(true);
  });

  it("declares a winner at five points, and each seat reads it", async () => {
    const harness = await play("friend");
    for (let i = 0; i < 6 && q("blade-p1")?.dataset.result === "none"; i += 1) {
      for (let j = 0; j < 40 && !ready("p1") && q("blade-p1")?.dataset.result === "none"; j += 1) {
        await run(harness, 4);
      }
      if (q("blade-p1")?.dataset.result !== "none") break;
      swipeTo("p1", BULL, i + 1);
      for (
        let j = 0;
        j < 40 && mode("p1") !== "stuck" && q("blade-p1")?.dataset.result === "none";
        j += 1
      ) {
        await run(harness, 4);
      }
    }
    await run(harness, 4);
    expect(q("blade-p1")?.dataset.result).toBe("won");
    expect(q("blade-p2")?.dataset.result).toBe("lost");
    expect(inSeat("p1", "status-p1")?.textContent).toBe("Red wins");
    expect(inSeat("p2", "status-p2")?.textContent).toBe("Red wins");
    expect(points("p1")).toBeGreaterThanOrEqual(5);
  }, 30000);

  it("runs the guard clock down from the full match time", async () => {
    const harness = await play("friend");
    const before = Number(inSeat("p1", "clock-p1")?.dataset.fill);
    expect(before).toBeGreaterThan(0.98);
    await run(harness, 240);
    expect(Number(inSeat("p1", "clock-p1")?.dataset.fill)).toBeLessThan(before - 0.02);
    expect(TIME_LIMIT).toBe(7200);
  });
});

describe("Blade Toss view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i: its zone is off and it throws by itself", async (level) => {
    const harness = await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("zone-p1")?.dataset.disabled).toBeUndefined();
    expect(inSeat("p2", "status-p2")?.textContent).toMatch(/^Bot/);
    // the bot throws within a few seconds; its blade appears in the player's picture
    let thrown = false;
    for (let i = 0; i < 200 && !thrown; i += 1) {
      await run(harness, 6);
      thrown = inSeat("p1", "blade-rival-p1") !== null || inSeat("p2", "blade-own-p2") !== null;
    }
    expect(thrown).toBe(true);
    // the player's own seat still takes a swipe
    for (let j = 0; j < 80 && !ready("p1"); j += 1) await run(harness, 6);
    swipeTo("p1", BULL);
    await run(harness, 2);
    expect(mode("p1")).toBe("flight");
  }, 60000);

  it("moves the bot's hand by itself and names it in the player's picture", async () => {
    const harness = await play("bot", 3);
    const start = Number(inSeat("p2", "hand-own-p2")?.dataset.x);
    let moved = false;
    for (let i = 0; i < 100 && !moved; i += 1) {
      await run(harness, 6);
      moved = Math.abs(Number(inSeat("p2", "hand-own-p2")?.dataset.x) - start) > 1;
    }
    expect(inSeat("p1", "points-p2-p1")).not.toBeNull();
    expect(moved || inSeat("p2", "blade-own-p2") !== null).toBe(true);
  }, 30000);
});

describe("Blade Toss view: reduced motion", () => {
  it("draws a stuck blade without the wobble and a flying one without the streak, and still plays", async () => {
    const harness = await play("friend", null, true);
    expect(q("blade-p1")?.dataset.reduced).toBe("true");
    swipeTo("p1", BULL);
    await run(harness, 12);
    expect(mode("p1")).toBe("flight");
    expect(all("p1", ".bt-streak")).toHaveLength(0);
    for (let i = 0; i < 40 && mode("p1") === "flight"; i += 1) await run(harness, 4);
    expect(mode("p1")).toBe("stuck");
    expect(all("p1", ".bt-blade--wobble")).toHaveLength(0);
  });

  it("draws the streak behind a flying blade when motion is allowed", async () => {
    const harness = await play("friend");
    swipeTo("p1", BULL);
    await run(harness, 12);
    expect(all("p1", ".bt-streak")).toHaveLength(1);
  });
});

describe("Blade Toss view: the seat view on its own", () => {
  const played: string[] = [];
  const props = (patch: Partial<BladeTossView> = {}): SeatProps<BladeTossView, BladeAction> => {
    const state = bladeTossCore.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    return {
      seat: "p1",
      view: { ...viewOf(state, "p1"), ...patch },
      phase: "playing",
      mode: "friend",
      isBot: false,
      scores: { p1: 0, p2: 0 },
      submit: () => true,
      size: SEAT_BOX,
      feel: createFeel({
        audio: { play: (id) => played.push(id) > 0 },
        haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
        settings: () => ({ sound: true, haptics: false, reducedMotion: false }),
        rng: createRng(2),
      }),
      reducedMotion: false,
    };
  };
  const mount = (p: SeatProps<BladeTossView, BladeAction>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<BladeSeat {...p} />, host);
    return host;
  };
  const status = (host: HTMLElement): string | undefined | null =>
    host.querySelector("[data-testid='status-p1']")?.textContent;
  const away = (
    base: BladeTossView,
    blade: Partial<BladeTossView["me"]["blade"]>,
  ): BladeTossView => ({
    ...base,
    ready: false,
    me: {
      ...base.me,
      guard: null,
      blade: { ...base.me.blade, ...blade },
    },
  });

  it("reads the result of a finished match and the wait before the match starts", () => {
    expect(status(mount(props({ winner: "p1" })))).toBe("Red wins");
    expect(status(mount(props({ winner: "p2" })))).toBe("Blue wins");
    expect(status(mount(props({ draw: true })))).toBe("A draw");
    expect(status(mount({ ...props(), phase: "countdown" }))).toBe("Get ready");
    expect(status(mount({ ...props(), isBot: true }))).toBe("Bot has its blade");
    expect(status(mount({ ...props(), isBot: true, mode: "bot" }))).toBe("Bot has its blade");
  });

  it("shows a blade in flight, stuck and dropped, and the empty hand while it is away", () => {
    const base = props().view;
    const tip = { x: 40, y: 100 };
    const tail = { x: 40, y: 112 };
    const flight = mount({
      ...props(),
      view: away(base, { mode: "flight", tip, tail, vx: 0, vy: -150, timer: 0 }),
    });
    expect(flight.querySelector("[data-testid='blade-own-p1']")?.getAttribute("data-mode")).toBe(
      "flight",
    );
    expect(flight.querySelector("[data-testid='hand-own-p1-empty']")).not.toBeNull();
    expect(status(flight)).toBe("Blade away");
    const stuck = mount({
      ...props(),
      view: away(base, { mode: "stuck", tip, tail, vx: 0, vy: 0, timer: 30 }),
    });
    expect(stuck.querySelector(".bt-blade--stuck")).not.toBeNull();
    expect(stuck.querySelector(".bt-blade--wobble")).not.toBeNull();
    expect(status(stuck)).toBe("Reloading");
    const dropped = mount({
      ...props(),
      view: away(base, { mode: "dropped", tip, tail, vx: 3, vy: 3, timer: 40 }),
    });
    expect(dropped.querySelector(".bt-blade--dropped")).not.toBeNull();
    expect(dropped.querySelector(".bt-blade--wobble")).toBeNull();
  });

  it("sounds a throw and a point once when the views change", async () => {
    const base = props();
    const host = mount(base);
    const tip = { x: 40, y: 100 };
    const tail = { x: 40, y: 112 };
    render(
      <BladeSeat
        {...base}
        view={away(base.view, { mode: "flight", tip, tail, vx: 0, vy: -150, timer: 0 })}
      />,
      host,
    );
    await settle();
    expect(played).toContain("tap");
    played.length = 0;
    const scored = away(base.view, { mode: "stuck", tip, tail, vx: 0, vy: 0, timer: 30 });
    render(<BladeSeat {...base} view={{ ...scored, points: { p1: 2, p2: 0 } }} />, host);
    await settle();
    expect(played).toContain("score");
    expect(host.querySelector<HTMLElement>("[data-testid='points-p1-p1']")?.dataset.points).toBe(
      "2",
    );
  });
});
