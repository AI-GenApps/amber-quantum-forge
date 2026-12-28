import type { CabView } from "@web-games/two-player-core/games/65-cab-dash";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import {
  CAB_DEPTH,
  dashDepths,
  depthOfRow,
  kmh,
  labelOf,
  laneAt,
  liftOf,
  lookOf,
  markDepths,
  remainingOf,
  roadY,
  rowOpacity,
  scaleAt,
  shareOf,
  stageScale,
  tiltOf,
  toPixels,
  treeDepths,
  wobbleOf,
} from "./road";
import { classify, SWIPE_MIN } from "./swipe";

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

type Dir = "left" | "right" | "up" | "down";
const VECTOR: Record<Dir, [number, number]> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
};

/** Swipes `distance` pixels in the seat's own frame (the top seat's screen is turned half a turn). */
const swipe = (seat: Seat, dir: Dir, id = 1, distance = 50): void => {
  const [dx, dy] = VECTOR[dir];
  const turn = seat === "p1" ? 1 : -1;
  const sx = seat === "p1" ? 195 : REGION.width - 195;
  const sy = seat === "p1" ? 200 : REGION.height - 200;
  touch(seat, "pointerdown", id, sx, sy);
  touch(seat, "pointermove", id, sx + dx * distance * turn, sy + dy * distance * turn);
  touch(seat, "pointerup", id, sx + dx * distance * turn, sy + dy * distance * turn);
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(65, "RP", {
    slug: "cab-dash",
    name: "Cab Dash",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "cab-dash", mode, level, seed: 8 });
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

const data = (seat: Seat, key: string): number => Number(q(`cd-${seat}`)?.dataset[key]);
const phase = (): string | undefined => q("match")?.dataset.phase;

const view = (patch: Partial<CabView> = {}, own: Partial<CabView["own"]> = {}): CabView => ({
  you: "p1",
  tick: 10,
  finish: 1200,
  own: {
    distance: 100,
    speed: 30,
    lane: 1,
    lanePos: 1,
    queued: null,
    air: 0,
    rest: 0,
    stumble: 0,
    ...own,
  },
  rows: [],
  rival: { distance: 90, speed: 30 },
  winner: null,
  events: [],
  ...patch,
});

describe("cab dash view: road maths", () => {
  it("projects the road: things shrink and rise toward the horizon", () => {
    expect(scaleAt(CAB_DEPTH)).toBe(1);
    expect(scaleAt(80)).toBeLessThan(scaleAt(20));
    expect(scaleAt(0)).toBeLessThan(4);
    expect(roadY(CAB_DEPTH)).toBe(318);
    expect(roadY(200)).toBeLessThan(roadY(40));
    expect(laneAt(1, 100)).toBe(195);
    expect(laneAt(0, CAB_DEPTH)).toBe(95);
    expect(laneAt(2, CAB_DEPTH)).toBe(295);
    expect(laneAt(2, 50)).toBeLessThan(laneAt(2, 10));
  });

  it("sizes cars and fades the ones that have gone by", () => {
    expect(depthOfRow(0)).toBe(CAB_DEPTH);
    expect(depthOfRow(40)).toBeGreaterThan(depthOfRow(10));
    expect(rowOpacity(10)).toBe(1);
    expect(rowOpacity(-3)).toBe(1);
    expect(rowOpacity(-6)).toBeLessThan(1);
    expect(rowOpacity(-8)).toBe(0);
    expect(lookOf(120, 1)).toEqual(lookOf(120, 1));
    expect(new Set([0, 1, 2, 3, 4, 5].map((n) => lookOf(n * 40, 0).colour)).size).toBeGreaterThan(
      1,
    );
  });

  it("moves dashes and trees with the distance driven, and holds them still when asked", () => {
    expect(dashDepths(0, false)).not.toEqual(dashDepths(3, false));
    expect(dashDepths(0, true)).toEqual(dashDepths(500, true));
    expect(treeDepths(0, false)[0]?.depth).not.toBe(treeDepths(10, false)[0]?.depth);
    expect(treeDepths(10, true)).toEqual(treeDepths(900, true));
    expect(markDepths(0, 1200)).toEqual([{ depth: 300 + CAB_DEPTH, finish: false }]);
    expect(markDepths(1100, 1200).some((mark) => mark.finish)).toBe(true);
    expect(markDepths(0, 1200).some((mark) => mark.finish)).toBe(false);
  });

  it("lifts, tilts and wobbles the cab, and reads the numbers", () => {
    expect(liftOf(0)).toBe(0);
    expect(liftOf(17)).toBeGreaterThan(50);
    expect(liftOf(33)).toBeCloseTo(0, 5);
    expect(tiltOf(0.5, 0)).toBeLessThan(0);
    expect(tiltOf(1.5, 2)).toBeGreaterThan(0);
    expect(tiltOf(1, 1)).toBe(0);
    expect(wobbleOf(0, false)).toBe(0);
    expect(wobbleOf(10, true)).toBe(0);
    expect(kmh(30)).toBe(108);
    expect(remainingOf(view())).toBe(1100);
    expect(shareOf(600, 1200)).toBe(0.5);
    expect(shareOf(5000, 1200)).toBe(1);
  });

  it("places a point of the drawing as a pixel, bottom anchored", () => {
    expect(stageScale(REGION)).toBeCloseTo(1, 1);
    expect(toPixels({ x: 195, y: 380 }, REGION)).toEqual({ x: 195, y: 380 });
    expect(toPixels({ x: 195, y: 318 }, { width: 390, height: 500 }).y).toBeGreaterThan(400);
  });

  it("words the seat's state", () => {
    expect(labelOf(view(), "p1", "playing", false).text).toBe("Swipe left, right or up");
    expect(labelOf(view(), "p1", "playing", true).text).toBe("Bot drives here");
    expect(labelOf(view({}, { stumble: 5 }), "p1", "playing", false).text).toBe("Crash!");
    expect(labelOf(view({ winner: "p1" }), "p1", "round-end", false).tone).toBe("won");
    expect(labelOf(view({ winner: "p2" }), "p1", "round-end", false).tone).toBe("lost");
    expect(labelOf(view({ winner: "draw" }), "p1", "round-end", false).text).toBe("Photo finish");
  });
});

describe("cab dash view: swipe reading", () => {
  it("picks the dominant axis, ignores short drags and a swipe down", () => {
    const from = { x: 100, y: 100 };
    expect(classify(from, { x: 100 + SWIPE_MIN, y: 100 })).toBe("right");
    expect(classify(from, { x: 60, y: 90 })).toBe("left");
    expect(classify(from, { x: 110, y: 50 })).toBe("up");
    expect(classify(from, { x: 100, y: 160 })).toBeNull();
    expect(classify(from, { x: 110, y: 100 })).toBeNull();
  });
});

describe("cab dash view: vs Friend", () => {
  it("draws a road in both seats, the top copy turned, with cars ahead and the cab in the middle lane", async () => {
    await play("friend");
    expect(q("cd-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='cd-p2']"),
    ).not.toBeNull();
    expect(phase()).toBe("playing");
    expect(data("p1", "lane")).toBe(1);
    expect(data("p2", "lane")).toBe(1);
    expect(data("p1", "rows")).toBeGreaterThan(0);
    expect(
      app?.host.querySelectorAll("[data-testid='cd-p1'] [data-testid='cd-car']").length,
    ).toBeGreaterThan(0);
    expect(q("cd-cab-p1")).not.toBeNull();
    expect(q("cd-label-p1")?.textContent).toBe("Swipe left, right or up");
    expect(q("cd-remain-p1")?.textContent).toContain("m to go");
    // Both seats drive the same traffic, so they see the same rows.
    expect(data("p1", "rows")).toBe(data("p2", "rows"));
  });

  it("changes lane on a swipe, once per swipe, never off the road, and makes progress", async () => {
    await play("friend");
    swipe("p1", "left");
    await settle();
    expect(data("p1", "lane")).toBe(0);
    expect(data("p2", "lane")).toBe(1);
    await run(20);
    expect(data("p1", "lanePos")).toBe(0);
    swipe("p1", "left");
    await run(20);
    expect(data("p1", "lane")).toBe(0);
    swipe("p1", "right");
    await run(20);
    expect(data("p1", "lane")).toBe(1);
    expect(data("p1", "distance")).toBeGreaterThan(0);
    expect(app?.audioPlayed).toContain("tap");
  });

  it("jumps on a swipe up and ignores a lane change while airborne", async () => {
    await play("friend");
    swipe("p1", "up");
    await run(4);
    expect(data("p1", "air")).toBeGreaterThan(0);
    expect(q("cd-label-p1")?.dataset.airborne).toBe("true");
    swipe("p1", "left", 2);
    await run(2);
    expect(data("p1", "lane")).toBe(1);
    await run(60);
    expect(data("p1", "air")).toBe(0);
  });

  it("does nothing for a tap, a short drag or a swipe down, and ignores a second finger", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointerup", 1, 195, 200);
    swipe("p1", "left", 2, 10);
    swipe("p1", "down", 3);
    await run(4);
    expect(data("p1", "lane")).toBe(1);
    expect(data("p1", "air")).toBe(0);
    // While one finger is down a second one does not count; the first still swipes.
    touch("p1", "pointerdown", 4, 195, 200);
    swipe("p1", "right", 5);
    touch("p1", "pointermove", 4, 145, 200);
    await run(4);
    expect(data("p1", "lane")).toBe(0);
    expect(data("p2", "lane")).toBe(1);
  });

  it("swipes both seats at once, each in its own frame", async () => {
    await play("friend");
    swipe("p1", "left", 1);
    swipe("p2", "right", 2);
    await run(4);
    expect(data("p1", "lane")).toBe(0);
    expect(data("p2", "lane")).toBe(2);
  });

  it("crashes into traffic, shows the puff and skid and slows the cab, then crowns the first across", async () => {
    await play("friend");
    // Seat 1 hops left once and then drives on; seat 2 just drives straight on through the traffic.
    swipe("p1", "left");
    let puff = false;
    for (let i = 0; i < 40 && !puff; i += 1) {
      await run(30);
      puff = q("cd-puff") !== null;
    }
    expect(puff || data("p1", "stumble") > 0 || data("p2", "stumble") > 0).toBe(true);
    for (let i = 0; i < 100 && phase() === "playing"; i += 1) await run(60);
    expect(phase()).toBe("round-end");
    const states = [q("cd-p1")?.dataset.state, q("cd-p2")?.dataset.state].sort();
    expect(states).toEqual(["lost", "won"]);
    const won = q("cd-p1")?.dataset.state === "won" ? "p1" : "p2";
    expect(q(`cd-label-${won}`)?.textContent).toBe("First across!");
    expect(app?.audioPlayed).toContain("hit");
  });
});

describe("cab dash view: vs Bot", () => {
  it("leaves the top seat to the bot, which swipes through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("cd-label-p2")?.textContent).toBe("Bot drives here");
    let changed = false;
    for (let i = 0; i < 30; i += 1) {
      await run(30);
      if (data("p2", "lane") !== 1 || data("p2", "air") > 0) changed = true;
    }
    expect(changed).toBe(true);
    expect(data("p2", "distance")).toBeGreaterThan(100);
    touch("p2", "pointerdown", 9, 195, 100);
    await settle();
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });
});

describe("cab dash view: reduced motion", () => {
  it("drives and swipes with still dashes, no tilt, no hop, no crash smoke", async () => {
    await play("friend", null, true);
    expect(q("cd-p1")?.dataset.reduced).toBe("true");
    const dashes = q("cd-dashes")?.getAttribute("d");
    swipe("p1", "left");
    await run(5);
    expect(q("cd-cab-p1")?.querySelector(".cd-cab")?.getAttribute("transform")).toContain(
      "rotate(0 ",
    );
    await run(15);
    swipe("p1", "up", 2);
    await run(5);
    expect(data("p1", "air")).toBeGreaterThan(0);
    expect(q("cd-cab-p1")?.querySelector(".cd-cab")?.getAttribute("transform")).toContain(
      "translate(95 318)",
    );
    await run(120);
    expect(q("cd-dashes")?.getAttribute("d")).toBe(dashes);
    for (let i = 0; i < 40; i += 1) {
      await run(30);
      expect(q("cd-puff")).toBeNull();
    }
  });
});
