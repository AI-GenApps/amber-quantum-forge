import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  ARRIVE_TICKS,
  canStartAt,
  finalPoint,
  flightProgress,
  START_SHARE,
  tableLayout,
  toPixels,
} from "./geometry";
import { game } from "./index";
import { ghostPath, measureSwipe, type SwipeSample } from "./swipe";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const text = (id: string): string => q(id)?.textContent ?? "";
const value = (id: string): string | null =>
  document.querySelector(`[data-testid="${id}"] .duo-hud__value`)?.textContent ?? null;

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };

const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

/** A pointer event with a fixed time stamp, at a point in the seat's own frame. */
const touch = (seat: Seat, type: string, point: { x: number; y: number }, t: number): void => {
  const client = seat === "p1" ? point : { x: REGION.width - point.x, y: REGION.height - point.y };
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    clientX: client.x,
    clientY: client.y,
  });
  Object.defineProperty(event, "timeStamp", { value: t });
  sizeZone(seat).dispatchEvent(event);
};

/** A straight upward swipe from (x0, y0) lasting 100 ms at `speed` points a second, leaning `lean` points. */
const swipe = async (
  seat: Seat,
  speed: number,
  options: { x?: number; y?: number; lean?: number } = {},
): Promise<void> => {
  const { x = 195, y = 340, lean = 0 } = options;
  const rise = speed * 0.1;
  touch(seat, "pointerdown", { x, y }, 0);
  touch(seat, "pointermove", { x: x + lean / 2, y: y - rise / 2 }, 50);
  touch(seat, "pointerup", { x: x + lean, y: y - rise }, 100);
  await settle();
};

/** The speed that lands the ball on the front cup (y = 62, 98 units from the thrower). */
const FRONT_CUP_SPEED = ((98 - 30) / 105) * 1400;

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(11, "AS", {
    slug: "cup-toss",
    name: "Cup Toss",
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "cup-toss", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

const cups = (seat: Seat): number =>
  app?.host.querySelectorAll(`[data-testid^='cup-${seat}-']`).length ?? -1;

describe("Cup Toss view: swipe maths", () => {
  const samples = (...points: [number, number, number][]): SwipeSample[] =>
    points.map(([x, y, t]) => ({ x, y, t }));

  it("reads the speed from the last stretch, so a flick counts and a rest afterwards does not", () => {
    expect(measureSwipe(samples([0, 300, 0], [0, 200, 100]))?.speed).toBeCloseTo(1000, 3);
    const rested = measureSwipe(samples([0, 300, 0], [0, 200, 100], [0, 200, 400]));
    expect(rested?.speed).toBe(0);
    expect(rested?.dy).toBe(-100);
    expect(measureSwipe([])).toBeNull();
  });

  it("never reads two events in one frame as an endless speed", () => {
    const flat = measureSwipe(samples([0, 300, 5], [0, 200, 5]));
    expect(flat?.speed).toBeCloseTo((100 / 16) * 1000, 3);
  });

  it("cuts the ghost path after its first stretch", () => {
    const path = ghostPath(samples([0, 300, 0], [0, 250, 10], [0, 150, 20]));
    const last = path[path.length - 1];
    expect(last?.y).toBeCloseTo(230, 5);
    expect(path).toHaveLength(3);
  });
});

describe("Cup Toss view: layout", () => {
  it("fits the table, with room for the strip and the label, in phone sized seats", () => {
    for (const size of [REGION, { width: 320, height: 300 }, { width: 430, height: 420 }]) {
      const layout = tableLayout(size);
      expect(layout.left).toBeGreaterThanOrEqual(0);
      expect(layout.left + layout.width).toBeLessThanOrEqual(size.width);
      expect(layout.top).toBeGreaterThanOrEqual(layout.stripHeight);
      expect(layout.top + layout.height).toBeLessThanOrEqual(size.height - 30 + 0.001);
    }
  });

  it("puts the farthest landing and the cups on the table, and lets a swipe start in the lower part only", () => {
    const layout = tableLayout(REGION);
    expect(toPixels(layout, 50, 25).y).toBeGreaterThan(layout.top);
    expect(toPixels(layout, 50, 62).y).toBeLessThan(toPixels(layout, 50, 150).y);
    expect(canStartAt(REGION, { y: REGION.height * (1 - START_SHARE) })).toBe(true);
    expect(canStartAt(REGION, { y: 100 })).toBe(false);
  });

  it("flies a ball from 0 to 1 and hops a table landing forward", () => {
    expect(flightProgress(10, 10, false)).toBe(0);
    expect(flightProgress(10 + ARRIVE_TICKS, 10, false)).toBe(1);
    expect(flightProgress(10, 10, true)).toBe(1);
    const hop = finalPoint({ seat: "p1", kind: "table", x: 40, y: 80, cup: null });
    expect(hop).toEqual({ x: 40, y: 68 });
  });
});

describe("Cup Toss view: vs Friend", () => {
  it("draws each seat's own six cups, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='cup-seat-p2']"),
    ).not.toBeNull();
    expect(cups("p1")).toBe(6);
    expect(cups("p2")).toBe(6);
    expect(text("cup-label-p1")).toBe("Ball 1 of 2: swipe up");
    expect(text("cup-label-p2")).toBe("Red is throwing");
    expect(q("cup-seat-p1")?.dataset.turn).toBe("yours");
    expect(q("cup-balls-p1")?.dataset.count).toBe("2");
  });

  it("drops the ball in the front cup on a good swipe and shows the result in both seats", async () => {
    await play("friend");
    await swipe("p1", FRONT_CUP_SPEED);
    expect(q("cup-balls-p1")?.dataset.count).toBe("1");
    expect(text("cup-label-p1")).toBe("Ball in the air");
    await run(ARRIVE_TICKS + 4);
    expect(q("cup-splash")).not.toBeNull();
    expect(cups("p1")).toBe(5);
    expect(value("cup-left-p1")).toBe("5");
    expect(text("cup-result-p1")).toBe("Red: Splash!");
    expect(text("cup-result-p2")).toBe("Red: Splash!");
    expect(app?.audioPlayed).toContain("score");
    expect(cups("p2")).toBe(6);
    await run(60);
    expect(text("cup-label-p1")).toBe("Ball 2 of 2: swipe up");
  });

  it("keeps the cup standing until the ball gets there", async () => {
    await play("friend");
    await swipe("p1", FRONT_CUP_SPEED);
    await run(5);
    expect(cups("p1")).toBe(6);
    await run(ARRIVE_TICKS);
    expect(cups("p1")).toBe(5);
  });

  it("passes the turn to the other seat after two balls, who swipes from its own side", async () => {
    await play("friend");
    for (let ball = 0; ball < 2; ball += 1) {
      await swipe("p1", 300);
      await run(80);
    }
    expect(q("cup-seat-p2")?.dataset.turn).toBe("yours");
    expect(text("cup-label-p2")).toBe("Ball 1 of 2: swipe up");
    await swipe("p2", FRONT_CUP_SPEED);
    await run(ARRIVE_TICKS + 4);
    expect(cups("p2")).toBe(5);
    expect(text("cup-result-p1")).toBe("Blue: Splash!");
  });

  it("ignores a swipe by the seat that is not throwing", async () => {
    await play("friend");
    await swipe("p2", FRONT_CUP_SPEED);
    expect(q("cup-balls-p1")?.dataset.count).toBe("2");
    expect(q("cup-balls-p2")?.dataset.count).toBe("0");
    await run(60);
    expect(cups("p2")).toBe(6);
  });

  it("asks for a longer, quicker swipe when it is too slow, and lets the ball be thrown again", async () => {
    await play("friend");
    await swipe("p1", 120);
    expect(text("cup-label-p1")).toBe("Swipe up, longer and quicker");
    expect(q("cup-balls-p1")?.dataset.count).toBe("2");
    await swipe("p1", FRONT_CUP_SPEED);
    expect(q("cup-balls-p1")?.dataset.count).toBe("1");
  });

  it("starts a swipe only in the lower part of the seat", async () => {
    await play("friend");
    await swipe("p1", FRONT_CUP_SPEED, { y: 120 });
    expect(q("cup-balls-p1")?.dataset.count).toBe("2");
  });

  it("follows the finger with a short ghost line while swiping", async () => {
    await play("friend");
    touch("p1", "pointerdown", { x: 195, y: 340 }, 0);
    touch("p1", "pointermove", { x: 195, y: 300 }, 40);
    await settle();
    expect(q("cup-ghost-p1")).not.toBeNull();
    touch("p1", "pointerup", { x: 195, y: 300 }, 50);
    await settle();
    expect(q("cup-ghost-p1")).toBeNull();
  });
});

describe("Cup Toss view: vs Bot", () => {
  it("leaves the top seat to the bot, which throws through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    await swipe("p1", 300);
    await run(80);
    await swipe("p1", 300);
    await run(80);
    expect(text("cup-label-p2")).toBe("Bot is throwing");
    await run(400);
    expect(text("cup-result-p1")).toMatch(/^Bot: /);
    expect(app?.host.querySelectorAll("[data-testid^='cup-ball-p2']").length).toBeGreaterThan(0);
  });

  it("lets the player throw against the bot", async () => {
    await play("bot", 1);
    await swipe("p1", FRONT_CUP_SPEED);
    expect(q("cup-balls-p1")?.dataset.count).toBe("1");
  });
});

describe("Cup Toss view: reduced motion", () => {
  it("still plays, with no splash and the ball at its mark at once", async () => {
    await play("friend", null, true);
    expect(q("cup-seat-p1")?.dataset.reduced).toBe("true");
    await swipe("p1", FRONT_CUP_SPEED);
    await run(2);
    expect(cups("p1")).toBe(5);
    await run(ARRIVE_TICKS + 2);
    expect(q("cup-splash")).toBeNull();
    expect(text("cup-result-p1")).toBe("Red: Splash!");
  });
});
