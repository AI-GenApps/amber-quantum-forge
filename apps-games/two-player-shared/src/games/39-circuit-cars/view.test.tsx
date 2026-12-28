import { createRng } from "@web-games/kit";
import {
  type CarAction,
  core as circuitCarsCore,
  LAPS,
  type RaceView,
} from "@web-games/two-player-core/games/39-circuit-cars";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { CarSeat } from "./CarSeat";
import { frameFor, placeWord, STICK_RADIUS, stadiumPoints, toPixel } from "./field";
import { game } from "./index";
import { makeCarSink } from "./stick";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const zone = (seat: Seat): HTMLElement => {
  const el = q(`zone-${seat}`);
  if (!el) throw new Error(`no zone for ${seat}`);
  el.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return el;
};
/** A touch at a point of the seat's own upright frame (the top seat's screen is turned half a turn). */
const touch = (
  seat: Seat,
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  at: { x: number; y: number },
): void => {
  const x = seat === "p1" ? at.x : REGION.width - at.x;
  const y = seat === "p1" ? at.y : REGION.height - at.y;
  zone(seat).dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};
const THUMB = { x: 195, y: 300 };
const num = (id: string, key: string): number => Number(q(id)?.getAttribute(`data-${key}`));
const carAt = (id: string): { x: number; y: number } => ({ x: num(id, "x"), y: num(id, "y") });

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  systemReduced = false,
  warmUp = 200,
): Promise<Harness> => {
  const entry = makeEntry(39, "RP", {
    slug: "circuit-cars",
    name: "Circuit Cars",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(systemReduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "circuit-cars", mode, level, seed: 4 });
  await settle();
  await settle();
  app.frames(warmUp);
  await settle();
  return app;
};
const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

describe("circuit cars view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(circuitCarsCore);
    expect(game.Seat).toBe(CarSeat);
  });

  it("shows the circuit and a little grass in a window centred on it", () => {
    const frame = frameFor(REGION);
    expect(frame.scale).toBeCloseTo(380 / 146, 5);
    const centre = toPixel(frame, { x: 50, y: 95 });
    expect(centre.x).toBeCloseTo(195, 5);
    expect(centre.y).toBeCloseTo(190, 5);
  });

  it("places tyres round both edges of the track, a few units apart", () => {
    const outer = stadiumPoints(9.6, 4.6);
    const inner = stadiumPoints(-9.6, 4.6);
    expect(outer.length).toBeGreaterThan(60);
    expect(inner.length).toBeGreaterThan(40);
    for (const p of [...outer, ...inner]) {
      expect(p.x).toBeGreaterThan(10);
      expect(p.x).toBeLessThan(90);
      expect(p.y).toBeGreaterThan(20);
      expect(p.y).toBeLessThan(170);
    }
    const gap = Math.hypot(
      (outer[1]?.x ?? 0) - (outer[0]?.x ?? 0),
      (outer[1]?.y ?? 0) - (outer[0]?.y ?? 0),
    );
    expect(gap).toBeGreaterThan(3.5);
    expect(gap).toBeLessThan(5.5);
  });

  it("names the places", () => {
    expect(placeWord(1)).toBe("1st");
    expect(placeWord(2)).toBe("2nd");
  });

  it("sends the stick with y flipped to point toward the far side, and releases on lift", () => {
    const sent: CarAction[] = [];
    const { sink } = makeCarSink(
      (a) => {
        sent.push(a);
        return true;
      },
      () => undefined,
    );
    sink.down(1, { x: 100, y: 100 }, 0);
    sink.move(1, { x: 100, y: 100 - STICK_RADIUS }, 10);
    const up = sent.at(-1);
    expect(up).toMatchObject({ type: "steer", x: 0 });
    expect((up as { y: number }).y).toBeCloseTo(1, 1);
    sink.move(1, { x: 100 + STICK_RADIUS, y: 100 }, 20);
    const right = sent.at(-1) as { x: number; y: number };
    expect(right.x).toBeCloseTo(1, 1);
    expect(Math.abs(right.y)).toBeLessThan(0.1);
    sink.down(2, { x: 10, y: 10 }, 30);
    sink.up(2, { x: 10, y: 10 }, 40);
    expect(sent.at(-1)).toMatchObject({ type: "steer" });
    sink.up(1, { x: 100, y: 100 }, 50);
    expect(sent.at(-1)).toEqual({ type: "release" });
  });
});

describe("circuit cars view: vs Friend", () => {
  it("draws the circuit in both seats: tyres, a start strip and two cars, the top seat turned", async () => {
    await play("friend");
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='cars-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`cars-track-${seat}`)?.querySelectorAll(".cars-tyre").length).toBeGreaterThan(100);
      expect(
        q(`cars-track-${seat}`)?.querySelector("[data-testid='cars-start-line']"),
      ).not.toBeNull();
      expect(q(`cars-me-${seat}`)).not.toBeNull();
      expect(q(`cars-rival-${seat}`)).not.toBeNull();
      expect(q(`cars-lap-${seat}`)?.textContent).toBe(`Lap 1/${LAPS}`);
      expect(["1st", "2nd"]).toContain(q(`cars-place-${seat}`)?.textContent);
    }
    // the top seat's track is turned half a turn, matching its turned cars
    expect(q("cars-track-p2")?.getAttribute("transform")).toContain("rotate(180");
    expect(q("cars-track-p1")?.getAttribute("transform")).toBeNull();
    // each seat sees its own car on the left straight, side by side with the rival's
    const mine = carAt("cars-me-p1");
    const theirs = carAt("cars-rival-p1");
    expect(Math.abs(mine.y - theirs.y)).toBeLessThan(4);
    expect(Math.abs(mine.x - theirs.x)).toBeGreaterThan(2);
    expect(num("cars-me-p1", "heading")).toBeCloseTo(-Math.PI / 2, 1);
  });

  it("drives each car with its own stick, two thumbs at once", async () => {
    await play("friend");
    const home1 = carAt("cars-me-p1");
    const home2 = carAt("cars-me-p2");
    // Both cars run clockwise. Seat 1's starts on the left straight heading up its screen; seat 2's
    // is turned half a turn, so it starts on the right straight heading down its own screen.
    touch("p1", "pointerdown", 1, THUMB);
    touch("p1", "pointermove", 1, { x: THUMB.x, y: THUMB.y - 50 });
    touch("p2", "pointerdown", 2, { x: 195, y: 150 });
    touch("p2", "pointermove", 2, { x: 195, y: 200 });
    await run(70);
    expect(carAt("cars-me-p1").y).toBeLessThan(home1.y - 8);
    expect(carAt("cars-me-p2").y).toBeGreaterThan(home2.y + 8);
    expect(num("cars-me-p2", "heading")).toBeCloseTo(Math.PI / 2, 1);
    expect(num("cars-me-p1", "speed")).toBeGreaterThan(10);
    expect(q("cars-stick-p1")).not.toBeNull();
    expect(q("cars-label-p1")?.textContent).toBe("");
    // seat 1 sees seat 2's car come up the track too, in seat 1's frame
    expect(carAt("cars-rival-p1").y).not.toBeCloseTo(home1.y, 0);
  });

  it("brakes when the thumb lifts and removes the stick", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, THUMB);
    touch("p1", "pointermove", 1, { x: THUMB.x, y: THUMB.y - 50 });
    await run(40);
    const fast = num("cars-me-p1", "speed");
    expect(fast).toBeGreaterThan(10);
    touch("p1", "pointerup", 1, { x: THUMB.x, y: THUMB.y - 50 });
    await settle();
    expect(q("cars-stick-p1")).toBeNull();
    await run(60);
    expect(num("cars-me-p1", "speed")).toBeLessThan(fast / 3);
    expect(q("cars-label-p1")?.textContent).toBe("Drag to steer, lift to brake");
  });

  it("turns the car toward where the stick points", async () => {
    await play("friend");
    const before = num("cars-me-p1", "heading");
    touch("p1", "pointerdown", 1, THUMB);
    touch("p1", "pointermove", 1, { x: THUMB.x - 50, y: THUMB.y });
    await run(12);
    // pushing left turns the heading from up (-pi/2) toward left (-pi)
    expect(num("cars-me-p1", "heading")).toBeLessThan(before - 0.2);
  });

  it("ignores a second finger in the same half", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, THUMB);
    touch("p1", "pointermove", 1, { x: THUMB.x, y: THUMB.y - 50 });
    touch("p1", "pointerdown", 2, { x: 80, y: 300 });
    touch("p1", "pointermove", 2, { x: 40, y: 300 });
    await run(30);
    expect(Math.abs(num("cars-me-p1", "heading") + Math.PI / 2)).toBeLessThan(0.15);
  });

  it("keeps a thumb that went down in the countdown steering once the race starts", async () => {
    await play("friend", null, false, 10);
    expect(q("match")?.getAttribute("data-phase")).toBe("countdown");
    const home = carAt("cars-me-p1");
    touch("p1", "pointerdown", 1, THUMB);
    touch("p1", "pointermove", 1, { x: THUMB.x, y: THUMB.y - 50 });
    await run(175);
    await run(5);
    await run(40);
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(carAt("cars-me-p1").y).toBeLessThan(home.y - 5);
  });
});

describe("circuit cars view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and drives by itself", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(q("cars-label-p2")?.textContent).toBe("Bot drives here");
    const before = carAt("cars-rival-p1");
    await run(90);
    const after = carAt("cars-rival-p1");
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(5);
  });

  it("takes no touches in the bot's seat", async () => {
    await play("bot", 2);
    touch("p2", "pointerdown", 9, THUMB);
    await run(2);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(q("cars-stick-p2")).toBeNull();
  });
});

describe("circuit cars view: reduced motion", () => {
  it("marks the view and draws no dust trail", async () => {
    await play("friend", null, true);
    expect(q("cars-p1")?.dataset.reduced).toBe("true");
    touch("p1", "pointerdown", 1, THUMB);
    touch("p1", "pointermove", 1, { x: THUMB.x, y: THUMB.y - 50 });
    await run(40);
    expect(num("cars-me-p1", "speed")).toBeGreaterThan(10);
    expect(app?.host.querySelectorAll(".cars-dust")).toHaveLength(0);
  });

  it("draws the dust trail when motion is allowed", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, THUMB);
    touch("p1", "pointermove", 1, { x: THUMB.x, y: THUMB.y - 50 });
    await run(40);
    expect(app?.host.querySelectorAll(".cars-dust").length).toBeGreaterThan(0);
  });
});

describe("circuit cars view: the finish on its own", () => {
  const heard: string[] = [];
  const props = (view: RaceView): SeatProps<RaceView, CarAction> => ({
    seat: "p1",
    view,
    phase: "round-end",
    mode: "friend",
    isBot: false,
    scores: { p1: 0, p2: 0 },
    submit: () => true,
    size: REGION,
    feel: createFeel({
      audio: {
        play: (id) => {
          heard.push(id);
          return true;
        },
      },
      haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
      settings: () => ({ sound: true, haptics: false, reducedMotion: false }),
      rng: createRng(2),
    }),
    reducedMotion: false,
  });
  const label = (view: RaceView): string | null | undefined => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<CarSeat {...props(view)} />, host);
    return host.querySelector("[data-testid='cars-label-p1']")?.textContent;
  };
  const base = (): RaceView =>
    circuitCarsCore.view(
      circuitCarsCore.init({
        seed: 3,
        options: {},
        rng: createRng(3),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      }),
      "p1",
    );

  it("plays a hit when the car loses a fifth of its speed in a frame, and a score for a new lap", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const feel = props(base()).feel;
    const mount = (view: RaceView): void => render(<CarSeat {...props(view)} feel={feel} />, host);
    const fast = { ...base().me, speed: 38 };
    mount({ ...base(), tick: 100, me: fast });
    await settle();
    mount({ ...base(), tick: 101, me: { ...fast, speed: 30.4 } });
    await settle();
    expect(heard).toContain("hit");
    heard.length = 0;
    mount({ ...base(), tick: 102, me: { ...fast, speed: 30.4, lap: 2 } });
    await settle();
    expect(heard).toContain("score");
    heard.length = 0;
    mount({ ...base(), tick: 103, me: { ...fast, speed: 30, lap: 2 } });
    await settle();
    expect(heard).toEqual([]);
  });

  it("says who won the race", () => {
    expect(label({ ...base(), result: "p1" })).toBe("Red wins the race");
    expect(label({ ...base(), result: "p2" })).toBe("Blue wins the race");
    expect(label({ ...base(), result: "draw" })).toBe("Dead heat");
  });
});
