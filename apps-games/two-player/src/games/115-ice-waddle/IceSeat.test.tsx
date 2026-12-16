import type { BirdView, IceView } from "@web-games/two-player-core/games/115-ice-waddle";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import {
  fishColour,
  headingOf,
  labelOf,
  modeOf,
  pixelsPerUnit,
  sinkProgress,
  speedOf,
  toPixels,
} from "./rink";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const zone = (seat: Seat): HTMLElement => {
  const el = q(`zone-${seat}`);
  if (!el) throw new Error(`no zone for ${seat}`);
  el.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return el;
};

const touch = (
  seat: Seat,
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  x: number,
  y: number,
): void => {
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

/** Puts a thumb down and drags it by (dx, dy) in the seat's own frame (the top seat's screen is turned). */
const drag = (seat: Seat, id: number, dx: number, dy: number): void => {
  const sx = seat === "p1" ? 195 : REGION.width - 195;
  const sy = seat === "p1" ? 200 : REGION.height - 200;
  const turn = seat === "p1" ? 1 : -1;
  touch(seat, "pointerdown", id, sx, sy);
  touch(seat, "pointermove", id, sx + dx * turn, sy + dy * turn);
};
const lift = (seat: Seat, id: number): void => touch(seat, "pointerup", id, 195, 200);

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(115, "RP", {
    slug: "ice-waddle",
    name: "Ice Waddle",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "ice-waddle", mode, level, seed: 6 });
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

const pos = (id: string): { x: number; y: number } => ({
  x: Number(q(id)?.dataset.x),
  y: Number(q(id)?.dataset.y),
});
const mode = (seat: Seat): string | undefined => q(`iw-bird-own-${seat}`)?.dataset.mode;
const fishOf = (seat: Seat): number => Number(q(`iw-${seat}`)?.dataset.fishOwn);
const phase = (): string | undefined => q("match")?.dataset.phase;

/** The fish nearest to a point, read from what the seat draws. */
const nearestFish = (
  seat: Seat,
  from: { x: number; y: number },
): { x: number; y: number } | null => {
  const marks = [...(q(`iw-${seat}`)?.querySelectorAll("[data-testid='iw-fish']") ?? [])];
  const points = marks.map((mark) => {
    const [x, y] = (mark.getAttribute("transform") ?? "")
      .replace(/translate\(([^)]*)\).*/, "$1")
      .split(" ");
    return { x: Number(x), y: Number(y) };
  });
  points.sort(
    (a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y),
  );
  return points[0] ?? null;
};

const bird = (patch: Partial<BirdView> = {}): BirdView => ({
  x: 50,
  y: 130,
  vx: 0,
  vy: 0,
  held: false,
  out: 0,
  immune: 0,
  ...patch,
});

const view = (patch: Partial<IceView> = {}): IceView => ({
  you: "p1",
  tick: 10,
  own: { ...bird(), stick: { x: 0, y: 0 } },
  rival: bird({ y: 30 }),
  fish: [],
  hole: { x: 50, y: 80, r: 14 },
  count: { own: 0, rival: 0 },
  target: 30,
  winner: null,
  events: [],
  ...patch,
});

describe("ice waddle view: rink maths", () => {
  it("fits the rink into the seat and places points as pixels", () => {
    expect(pixelsPerUnit(REGION)).toBeCloseTo(380 / 176);
    expect(toPixels({ x: 50, y: 80 }, REGION)).toEqual({ x: 195, y: 190 });
    expect(toPixels({ x: 50, y: 130 }, REGION).y).toBeGreaterThan(190);
  });

  it("reads a bird's heading and what it is doing", () => {
    expect(speedOf({ vx: 3, vy: 4 })).toBe(5);
    expect(headingOf({ vx: 0, vy: -20 }, 99)).toBeCloseTo(0);
    expect(headingOf({ vx: 20, vy: 0 }, 0)).toBeCloseTo(90);
    expect(headingOf({ vx: 0, vy: 0 }, 42)).toBe(42);
    expect(modeOf(bird())).toBe("stand");
    expect(modeOf(bird({ vy: -30, held: true }))).toBe("walk");
    expect(modeOf(bird({ vy: -30, held: false }))).toBe("slide");
    expect(modeOf(bird({ out: 80 }))).toBe("sunk");
    expect(modeOf(bird({ out: 30 }))).toBe("out");
    expect(sinkProgress(bird({ out: 90 }))).toBe(0);
    expect(sinkProgress(bird({ out: 30 }))).toBe(1);
    expect(sinkProgress(bird())).toBe(0);
    expect(fishColour({ x: 10, y: 20 })).toBe(fishColour({ x: 10, y: 20 }));
  });

  it("words the seat's state", () => {
    expect(labelOf(view(), "p1", "playing", false).text).toBe("Hold to walk, let go to slide");
    expect(labelOf(view(), "p1", "playing", true).text).toBe("Bot waddles here");
    expect(labelOf(view(), "p1", "countdown", false).text).toBe("Get ready");
    expect(
      labelOf(
        view({ own: { ...bird({ out: 50 }), stick: { x: 0, y: 0 } } }),
        "p1",
        "playing",
        false,
      ).text,
    ).toBe("In the hole!");
    expect(labelOf(view({ winner: "p1" }), "p1", "round-end", false).tone).toBe("won");
    expect(labelOf(view({ winner: "p2" }), "p1", "round-end", false).tone).toBe("lost");
  });
});

describe("ice waddle view: vs Friend", () => {
  it("draws the rink, hole, fish and both birds in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("iw-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='iw-p2']"),
    ).not.toBeNull();
    expect(phase()).toBe("playing");
    expect(q("iw-hole")).not.toBeNull();
    expect(app?.host.querySelectorAll("[data-testid='iw-p1'] [data-testid='iw-fish']").length).toBe(
      3,
    );
    expect(q("iw-label-p1")?.textContent).toBe("Hold to walk, let go to slide");
    expect(q("iw-count-own-p1")?.textContent).toBe("0/30");
    // Each seat's own bird stands at its own end, and the rival's at the far end.
    expect(pos("iw-bird-own-p1").y).toBeGreaterThan(100);
    expect(pos("iw-bird-own-p2").y).toBeGreaterThan(100);
    expect(pos("iw-bird-rival-p1").y).toBeLessThan(60);
    expect(pos("iw-bird-rival-p1").x).toBeCloseTo(100 - pos("iw-bird-own-p2").x, 1);
  });

  it("walks while the finger is down and slides on when it lifts", async () => {
    await play("friend");
    const start = pos("iw-bird-own-p1");
    drag("p1", 1, 40, 0);
    await run(30);
    expect(mode("p1")).toBe("walk");
    expect(q("iw-flurry")).not.toBeNull();
    expect(q("iw-knob-p1")).not.toBeNull();
    const walked = pos("iw-bird-own-p1");
    expect(walked.x).toBeGreaterThan(start.x + 5);
    expect(Math.abs(walked.y - start.y)).toBeLessThan(1);
    lift("p1", 1);
    await run(2);
    expect(q("iw-knob-p1")).toBeNull();
    expect(mode("p1")).toBe("slide");
    const slid = pos("iw-bird-own-p1");
    await run(20);
    expect(pos("iw-bird-own-p1").x).toBeGreaterThan(slid.x + 2);
    // Both seats see the same bird: the rival's copy in the other seat is that bird turned.
    expect(pos("iw-bird-rival-p2").x).toBeCloseTo(100 - pos("iw-bird-own-p1").x, 1);
  });

  it("steers seat 2 toward the middle in its own frame while seat 1 drags at once", async () => {
    await play("friend");
    const a = pos("iw-bird-own-p1");
    const b = pos("iw-bird-own-p2");
    drag("p2", 7, 0, -40);
    drag("p1", 8, 0, -40);
    touch("p1", "pointerdown", 9, 100, 200);
    touch("p1", "pointermove", 9, 100, 120);
    await run(20);
    expect(pos("iw-bird-own-p2").y).toBeLessThan(b.y - 4);
    expect(pos("iw-bird-own-p1").y).toBeLessThan(a.y - 4);
    expect(Math.abs(pos("iw-bird-own-p1").x - a.x)).toBeLessThan(1);
  });

  it("takes a fish by walking onto it, with a score sound", async () => {
    await play("friend");
    for (let i = 0; i < 140 && fishOf("p1") === 0; i += 1) {
      const here = pos("iw-bird-own-p1");
      const fish = nearestFish("p1", here);
      if (!fish) break;
      const dx = fish.x - here.x;
      const dy = fish.y - here.y;
      const length = Math.hypot(dx, dy) || 1;
      lift("p1", 1);
      drag("p1", 1, (dx / length) * 40, (dy / length) * 40);
      await run(6);
    }
    expect(fishOf("p1")).toBeGreaterThanOrEqual(1);
    expect(q("iw-count-own-p1")?.textContent).toBe(`${fishOf("p1")}/30`);
    expect(q("iw-count-rival-p2")?.textContent).toBe(`${fishOf("p1")}/30`);
    expect(app?.audioPlayed).toContain("score");
  });

  it("drops a bird into the hole, then brings it back protected at its own end", async () => {
    await play("friend");
    drag("p1", 1, 0, -40);
    let sunk = false;
    for (let i = 0; i < 60 && !sunk; i += 1) {
      await run(3);
      sunk =
        (q("iw-p1")?.querySelector("[data-testid='iw-label-p1']")?.textContent ?? "") ===
        "In the hole!";
    }
    expect(sunk).toBe(true);
    expect(app?.audioPlayed).toContain("hit");
    lift("p1", 1);
    for (let i = 0; i < 60 && q("iw-immune") === null; i += 1) await run(3);
    expect(q("iw-immune")).not.toBeNull();
    expect(pos("iw-bird-own-p1").y).toBeGreaterThan(120);
    expect(q("iw-label-p1")?.textContent).not.toBe("In the hole!");
  });
});

describe("ice waddle view: vs Bot", () => {
  it("leaves the top seat to the bot, which goes after the fish through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("iw-label-p2")?.textContent).toBe("Bot waddles here");
    expect(q("iw-knob-p2")).toBeNull();
    const start = pos("iw-bird-own-p2");
    await run(240);
    expect(pos("iw-bird-own-p2")).not.toEqual(start);
    expect(pos("iw-bird-rival-p1").y).toBeCloseTo(160 - pos("iw-bird-own-p2").y, 1);
    touch("p2", "pointerdown", 9, 195, 100);
    await settle();
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });
});

describe("ice waddle view: reduced motion", () => {
  it("walks and slides without the snow flurry", async () => {
    await play("friend", null, true);
    expect(q("iw-p1")?.dataset.reduced).toBe("true");
    drag("p1", 1, 40, 0);
    await run(30);
    expect(mode("p1")).toBe("walk");
    expect(q("iw-flurry")).toBeNull();
    lift("p1", 1);
    await run(2);
    expect(mode("p1")).toBe("slide");
  });
});
