import { createRng } from "@web-games/kit";
import {
  type BambooAction,
  type BambooView,
  core as bambooSliceCore,
  view as viewOf,
} from "@web-games/two-player-core/games/44-bamboo-slice";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { BambooSeat } from "./BambooSeat";
import { boxOf, fieldToSeat, GRAB_RADIUS, restOf, seatToField } from "./geometry";
import { game } from "./index";
import { CURVE_GAIN, readSwipe } from "./swipe";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
const SEAT_BOX = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const inSeat = (seat: Seat, id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;
const standing = (seat: Seat, row: "own" | "rival", i: number): string | undefined =>
  inSeat(seat, `cane-${row}-${i}`)?.dataset.standing;
const caneCount = (seat: Seat, row: "own" | "rival"): number =>
  app?.host.querySelectorAll(
    `[data-seat='${seat}'] [data-testid^='cane-${row}-'][data-standing='true']`,
  ).length ?? 0;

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
/** The star's rest circle, as a point of the seat's frame. */
const STAR = fieldToSeat(SEAT_BOX, { x: 0, y: 0 }, restOf(true));
/** Presses on the star, optionally bows through `via`, and lifts `by` away. */
const swipe = (
  seat: Seat,
  by: { x: number; y: number },
  via?: { x: number; y: number },
  id = 1,
): void => {
  pointer(seat, "pointerdown", id, STAR);
  if (via) pointer(seat, "pointermove", id, { x: STAR.x + via.x, y: STAR.y + via.y });
  pointer(seat, "pointermove", id, { x: STAR.x + by.x, y: STAR.y + by.y });
  pointer(seat, "pointerup", id, { x: STAR.x + by.x, y: STAR.y + by.y });
};

const thrower = (): Seat | null =>
  q("bamboo-p1")?.dataset.turn === "yours"
    ? "p1"
    : q("bamboo-p2")?.dataset.turn === "yours"
      ? "p2"
      : null;
const stage = (): string | undefined => q("bamboo-p1")?.dataset.stage;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(44, "AS", {
    slug: "bamboo-slice",
    name: "Bamboo Slice",
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "bamboo-slice", mode, level, seed: 5 });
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

/** Runs frames until the return beat shows (the page only updates after a settle). */
const landed = async (harness: Harness): Promise<void> => {
  for (let i = 0; i < 80 && stage() !== "return"; i += 1) {
    harness.frames(2);
    await settle();
  }
};

describe("Bamboo Slice view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(bambooSliceCore);
    expect(game.Seat).toBe(BambooSeat);
  });

  it("maps seat pixels to field units and back", () => {
    const at = { x: 120, y: 90 };
    const there = seatToField(SEAT_BOX, { x: 3, y: 2 }, at);
    const back = fieldToSeat(SEAT_BOX, { x: 3, y: 2 }, there);
    expect(back.x).toBeCloseTo(at.x, 6);
    expect(back.y).toBeCloseTo(at.y, 6);
    const rest = seatToField(SEAT_BOX, { x: 0, y: 0 }, STAR);
    expect(rest.x).toBeCloseTo(50, 6);
    expect(rest.y).toBeCloseTo(110, 6);
    expect(GRAB_RADIUS).toBeGreaterThan(6);
    expect(boxOf(null, SEAT_BOX)).toBe(SEAT_BOX);
  });

  it("reads a straight swipe as no bend and a bowed one as a bend toward the bowed side", () => {
    const straight = readSwipe([
      { x: 100, y: 300, t: 0 },
      { x: 100, y: 200, t: 50 },
      { x: 100, y: 100, t: 100 },
    ]);
    expect(straight).toMatchObject({ dx: 0, dy: -200 });
    expect(straight?.curve).toBeCloseTo(0, 9);
    expect(straight?.speed).toBeCloseTo(2000, 3);
    const right = readSwipe([
      { x: 100, y: 300, t: 0 },
      { x: 140, y: 200, t: 50 },
      { x: 100, y: 100, t: 100 },
    ]);
    expect(right?.curve).toBeCloseTo((40 / 200) * CURVE_GAIN, 6);
    const left = readSwipe([
      { x: 100, y: 300, t: 0 },
      { x: 60, y: 200, t: 50 },
      { x: 100, y: 100, t: 100 },
    ]);
    expect(left?.curve).toBeCloseTo(-(40 / 200) * CURVE_GAIN, 6);
    const wild = readSwipe([
      { x: 100, y: 300, t: 0 },
      { x: 300, y: 200, t: 50 },
      { x: 100, y: 100, t: 100 },
    ]);
    expect(wild?.curve).toBe(1);
  });

  it("gives no swipe for a finger that never moved and ignores a slow wind-up", () => {
    expect(readSwipe([{ x: 1, y: 1, t: 0 }])).toBeNull();
    expect(
      readSwipe([
        { x: 1, y: 1, t: 0 },
        { x: 1, y: 1, t: 30 },
      ]),
    ).toBeNull();
    const slowThenFlick = readSwipe([
      { x: 100, y: 300, t: 0 },
      { x: 100, y: 290, t: 1000 },
      { x: 100, y: 200, t: 1060 },
    ]);
    expect(slowThenFlick?.speed).toBeGreaterThan(1000);
  });
});

describe("Bamboo Slice view: vs Friend", () => {
  it("draws both rows in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bamboo-p2']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='bamboo-p1']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(caneCount(seat, "own")).toBe(7);
      expect(caneCount(seat, "rival")).toBe(7);
      expect(inSeat(seat, "star")).not.toBeNull();
      expect(inSeat(seat, `left-own-${seat}`)?.dataset.left).toBe("7");
    }
    const first = thrower() ?? "p1";
    const waiting = other(first);
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Swipe up from the star");
    expect(inSeat(waiting, `status-${waiting}`)?.textContent).toBe(
      `${waiting === "p1" ? "Blue" : "Red"} is aiming`,
    );
    // the star rests in the thrower's half of its own frame and in the far half for the waiting seat
    expect(Number(inSeat(first, "star")?.dataset.y)).toBeCloseTo(110, 0);
    expect(Number(inSeat(waiting, "star")?.dataset.y)).toBeCloseTo(50, 0);
  });

  it("follows the finger with a ghost, throws on lift and cuts the canes in its way", async () => {
    const harness = await play("friend");
    const first = thrower() ?? "p1";
    const rest = other(first);
    pointer(first, "pointerdown", 1, STAR);
    pointer(first, "pointermove", 1, { x: STAR.x, y: STAR.y - 60 });
    harness.frames(1);
    await settle();
    expect(inSeat(first, "ghost")).not.toBeNull();
    expect(inSeat(rest, "ghost")).toBeNull();
    pointer(first, "pointermove", 1, { x: STAR.x, y: STAR.y - 160 });
    pointer(first, "pointerup", 1, { x: STAR.x, y: STAR.y - 160 });
    harness.frames(2);
    await settle();
    expect(stage()).toBe("flight");
    expect(inSeat(first, "ghost")).toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Star away");
    expect(inSeat(rest, `status-${rest}`)?.textContent).toBe("Incoming");
    // the star flies away from the thrower, and toward the waiting seat's own row
    harness.frames(30);
    await settle();
    expect(Number(inSeat(first, "star")?.dataset.y)).toBeLessThan(80);
    expect(Number(inSeat(rest, "star")?.dataset.y)).toBeGreaterThan(80);
    await landed(harness);
    // straight up cuts the middle cane of the rival's row: far row for the thrower, near row for the other
    expect(standing(first, "rival", 3)).toBe("false");
    expect(standing(rest, "own", 3)).toBe("false");
    expect(caneCount(first, "rival")).toBe(6);
    expect(caneCount(rest, "own")).toBe(6);
    expect(caneCount(first, "own")).toBe(7);
    expect(inSeat(first, `throws-${first}`)?.textContent).toBe("Throw 1 of 14");
    expect(inSeat(first, "falling-rival-3")).not.toBeNull();
    expect(inSeat(rest, "falling-own-3")).not.toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Cut one cane");
    expect(inSeat(rest, `status-${rest}`)?.textContent).toBe("Lost one cane");
    expect(harness.audioPlayed).toContain("hit");
    // after the return beat the turn passes to the other seat
    harness.frames(40);
    await settle();
    expect(thrower()).toBe(rest);
  });

  it("bends the star toward the side the swipe bows to", async () => {
    const harness = await play("friend");
    const first = thrower() ?? "p1";
    swipe(first, { x: 0, y: -160 }, { x: 40, y: -80 });
    harness.frames(2);
    await settle();
    await landed(harness);
    // curve 0.75 bends the crossing to about x = 66: the cane at the right of the middle goes
    expect(standing(first, "rival", 4)).toBe("false");
    expect(standing(first, "rival", 3)).toBe("true");
    expect(caneCount(first, "rival")).toBe(6);
  });

  it("ignores the waiting seat, a press away from the star, a short swipe and a second finger", async () => {
    const harness = await play("friend");
    const first = thrower() ?? "p1";
    swipe(other(first), { x: 0, y: -160 });
    harness.frames(2);
    await settle();
    expect(stage()).toBe("aim");
    // a press far from the star never starts a swipe
    pointer(first, "pointerdown", 1, { x: 20, y: 20 });
    pointer(first, "pointermove", 1, { x: 20, y: -140 });
    pointer(first, "pointerup", 1, { x: 20, y: -140 });
    harness.frames(1);
    await settle();
    expect(stage()).toBe("aim");
    expect(inSeat(first, "ghost")).toBeNull();
    // a swipe under 30 points is refused, says so, and can be retried
    swipe(first, { x: 0, y: -10 });
    harness.frames(1);
    await settle();
    expect(stage()).toBe("aim");
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Swipe up, longer and faster");
    // a downward swipe is not a throw either
    swipe(first, { x: 0, y: 120 }, undefined, 2);
    harness.frames(1);
    await settle();
    expect(stage()).toBe("aim");
    // the second finger does not throw
    pointer(first, "pointerdown", 3, STAR);
    pointer(first, "pointerdown", 4, STAR);
    pointer(first, "pointermove", 4, { x: STAR.x, y: STAR.y - 200 });
    pointer(first, "pointerup", 4, { x: STAR.x, y: STAR.y - 200 });
    harness.frames(1);
    await settle();
    expect(stage()).toBe("aim");
    pointer(first, "pointerup", 3, STAR);
    harness.frames(1);
    await settle();
    expect(stage()).toBe("aim");
    swipe(first, { x: 0, y: -160 }, undefined, 5);
    harness.frames(2);
    await settle();
    expect(stage()).toBe("flight");
  });

  it("runs the swipe clock down while the seat waits", async () => {
    const harness = await play("friend");
    const first = thrower() ?? "p1";
    const before = Number(inSeat(first, `clock-${first}`)?.dataset.fill);
    harness.frames(120);
    await settle();
    expect(Number(inSeat(first, `clock-${first}`)?.dataset.fill)).toBeLessThan(before - 0.2);
    expect(Number(inSeat(other(first), `clock-${other(first)}`)?.dataset.fill)).toBe(0);
  });
});

describe("Bamboo Slice view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and throws by itself", async (level) => {
    const harness = await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(inSeat("p1", "left-rival-p1")?.textContent).toContain("Bot");
    expect(inSeat("p2", `status-p2`)?.textContent).not.toBe("");
    let turns = 0;
    for (let i = 0; i < 60 && turns < 2; i += 1) {
      if (thrower() === "p1" && stage() === "aim") {
        swipe("p1", { x: 0, y: -160 }, undefined, i + 1);
        turns += 1;
      }
      harness.frames(40);
      await settle();
    }
    expect(turns).toBeGreaterThanOrEqual(1);
    // the bot threw too: its seat counts a throw of its own
    expect(inSeat("p2", "throws-p2")?.textContent).toMatch(/Throw/);
    expect(q("zone-p1")?.dataset.disabled).toBeUndefined();
  });

  it("the bot's throw lands on the player's own row and sounds from the player's seat", async () => {
    const harness = await play("bot", 3);
    for (let i = 0; i < 30 && thrower() !== "p2"; i += 1) {
      if (thrower() === "p1" && stage() === "aim") swipe("p1", { x: 0, y: -160 }, undefined, i + 1);
      harness.frames(30);
      await settle();
    }
    expect(thrower()).toBe("p2");
    harness.frames(300);
    await settle();
    expect(caneCount("p1", "own")).toBeLessThan(7);
    expect(harness.audioPlayed.filter((id) => id === "hit").length).toBeGreaterThanOrEqual(2);
  });
});

describe("Bamboo Slice view: reduced motion", () => {
  it("stops the star spinning and the canes tumbling, and still plays", async () => {
    const harness = await play("friend", null, true);
    expect(q("bamboo-p1")?.dataset.reduced).toBe("true");
    expect(app?.host.querySelector(".bs-star--idle")).toBeNull();
    expect(app?.host.querySelector(".bs-grab")).toBeNull();
    swipe(thrower() ?? "p1", { x: 0, y: -160 });
    harness.frames(2);
    await settle();
    await landed(harness);
    expect(app?.host.querySelector(".bs-fall")).not.toBeNull();
    expect(app?.host.querySelector(".bs-fall:not(.bs-fall--still)")).toBeNull();
    expect(caneCount("p1", "rival") + caneCount("p2", "rival")).toBe(13);
  });
});

describe("Bamboo Slice view: the seat view on its own", () => {
  const played: string[] = [];
  const props = (patch: Partial<BambooView> = {}): SeatProps<BambooView, BambooAction> => {
    const state = bambooSliceCore.init({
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
  const mount = (p: SeatProps<BambooView, BambooAction>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<BambooSeat {...p} />, host);
    return host;
  };

  it("shows the result of a finished match", () => {
    const won = mount(props({ stage: "over", winner: "p1" }));
    expect(won.querySelector("[data-testid='status-p1']")?.textContent).toBe("Red wins");
    expect(won.querySelector("[data-testid='bamboo-p1']")?.getAttribute("data-result")).toBe("won");
    expect(won.querySelector("[data-testid='star']")).toBeNull();
    const lost = mount(props({ stage: "over", winner: "p2" }));
    expect(lost.querySelector("[data-testid='status-p1']")?.textContent).toBe("Blue wins");
    const draw = mount(props({ stage: "over", draw: true }));
    expect(draw.querySelector("[data-testid='status-p1']")?.textContent).toBe("A draw");
  });

  it("says Get ready before play and shows two cut canes as stumps", () => {
    const ready = mount({ ...props(), phase: "countdown" });
    expect(ready.querySelector("[data-testid='status-p1']")?.textContent).toBe("Get ready");
    const cut = mount(props({ targets: [true, false, true, true, false, true, true] }));
    expect(
      cut.querySelectorAll("[data-testid^='cane-rival-'][data-standing='false']"),
    ).toHaveLength(2);
    expect(cut.querySelectorAll("[data-testid^='cane-rival-'][data-standing='true']")).toHaveLength(
      5,
    );
  });

  it("explains a lost throw", () => {
    const base = props();
    const lost = {
      byYou: true,
      lost: true,
      out: false,
      heading: 0,
      spin: 0,
      crossX: 0,
      cut: [],
      path: [],
    };
    const host = mount({ ...base, view: { ...base.view, stage: "return", last: lost } });
    expect(host.querySelector("[data-testid='status-p1']")?.textContent).toBe("Out of time");
  });
});
