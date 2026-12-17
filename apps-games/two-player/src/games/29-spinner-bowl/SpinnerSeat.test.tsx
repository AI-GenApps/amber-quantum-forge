import type { SpinnerView } from "@web-games/two-player-core/games/29-spinner-bowl";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  fallScale,
  labelOf,
  pixelsPerUnit,
  rimGap,
  spinAngle,
  squeezing,
  toPixels,
  toStage,
} from "./bowl";
import { game } from "./index";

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

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(29, "RP", {
    slug: "spinner-bowl",
    name: "Spinner Bowl",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "spinner-bowl", mode, level, seed: 3 });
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
const phase = (): string | undefined => q("match")?.dataset.phase;

const view = (patch: Partial<SpinnerView> = {}): SpinnerView => ({
  you: "p1",
  tick: 10,
  radius: 70,
  own: { x: 0, y: -30, vx: 0, vy: 0, stick: { x: 0, y: 0 } },
  rival: { x: 0, y: 30, vx: 0, vy: 0 },
  winner: null,
  events: [],
  ...patch,
});

describe("spinner bowl view: bowl maths", () => {
  it("flips the seat frame into the drawing and back to pixels", () => {
    expect(toStage({ x: 4, y: 10 })).toEqual({ x: 4, y: -10 });
    expect(pixelsPerUnit(REGION)).toBeCloseTo(380 / 192);
    const centre = toPixels({ x: 0, y: 0 }, REGION);
    expect(centre).toEqual({ x: 195, y: 190 });
    expect(toPixels({ x: 0, y: -30 }, REGION).y).toBeGreaterThan(centre.y);
  });

  it("measures the rim gap, the fall and the squeeze", () => {
    expect(rimGap({ x: 30, y: 40 }, 70)).toBe(20);
    expect(rimGap({ x: 70, y: 30 }, 70)).toBeLessThan(0);
    expect(fallScale({ x: 0, y: 10 }, 70)).toBe(1);
    expect(fallScale({ x: 0, y: 77 }, 70)).toBeLessThan(1);
    expect(fallScale({ x: 0, y: 200 }, 70)).toBe(0.35);
    expect(squeezing(70)).toBe(false);
    expect(squeezing(60)).toBe(true);
    expect(spinAngle(10, true)).toBe(0);
    expect(spinAngle(10, false)).toBeGreaterThan(0);
  });

  it("words the seat's state", () => {
    expect(labelOf(view(), "p1", "playing", false).text).toBe("Drag to steer");
    expect(labelOf(view(), "p1", "playing", true).text).toBe("Bot steers here");
    expect(labelOf(view(), "p1", "countdown", false).text).toBe("Get ready");
    expect(labelOf(view({ winner: "p1" }), "p1", "round-end", false).tone).toBe("won");
    expect(labelOf(view({ winner: "p2" }), "p1", "round-end", false).tone).toBe("lost");
    expect(labelOf(view({ winner: "draw" }), "p1", "round-end", false).text).toBe("Both fell");
  });
});

describe("spinner bowl view: vs Friend", () => {
  it("draws the whole bowl in both seats, the top copy turned, each own top at the bottom", async () => {
    await play("friend");
    expect(q("sb-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='sb-p2']"),
    ).not.toBeNull();
    expect(phase()).toBe("playing");
    expect(q("sb-bowl")).not.toBeNull();
    expect(q("sb-label-p1")?.textContent).toBe("Drag to steer");
    // In its own frame each seat's top starts below the middle and the rival's above it.
    expect(pos("sb-top-own-p1").y).toBeCloseTo(-30, 0);
    expect(pos("sb-top-own-p2").y).toBeCloseTo(-30, 0);
    expect(pos("sb-top-rival-p1").y).toBeCloseTo(30, 0);
    expect(q("sb-pad-own-p1")).not.toBeNull();
  });

  it("steers seat 1's top up the bowl and releases to glide", async () => {
    await play("friend");
    const start = pos("sb-top-own-p1");
    drag("p1", 1, 0, -40);
    await run(30);
    const moved = pos("sb-top-own-p1");
    expect(moved.y).toBeGreaterThan(start.y + 5);
    expect(Math.abs(moved.x - start.x)).toBeLessThan(0.5);
    expect(q("sb-knob-p1")).not.toBeNull();
    // The rival's seat sees the same top turned half a turn.
    expect(pos("sb-top-rival-p2").y).toBeCloseTo(-moved.y, 1);
    touch("p1", "pointerup", 1, 195, 160);
    await run(2);
    expect(q("sb-knob-p1")).toBeNull();
    const after = pos("sb-top-own-p1");
    await run(10);
    expect(pos("sb-top-own-p1").y).toBeGreaterThan(after.y - 0.01);
  });

  it("steers both seats at once, each in its own frame, and ignores a second finger", async () => {
    await play("friend");
    drag("p1", 1, 0, -40);
    drag("p2", 7, 0, -40);
    touch("p1", "pointerdown", 2, 100, 200);
    touch("p1", "pointermove", 2, 200, 200);
    await run(20);
    const a = pos("sb-top-own-p1");
    const b = pos("sb-top-own-p2");
    expect(a.y).toBeGreaterThan(-30);
    expect(b.y).toBeGreaterThan(-30);
    // The second finger of seat 1 did not push the top sideways.
    expect(Math.abs(a.x)).toBeLessThan(0.5);
  });

  it("bumps the tops together with dust and a hit sound, then drops a spinner over the rim", async () => {
    await play("friend");
    drag("p1", 1, 0, -40);
    drag("p2", 7, 0, -40);
    let dust = false;
    for (let i = 0; i < 80 && !dust; i += 1) {
      await run(2);
      dust = q("sb-dust") !== null;
    }
    expect(dust).toBe(true);
    expect(app?.audioPlayed).toContain("hit");
    // Seat 2 lets go and seat 1 keeps pushing: seat 2 is shoved over the rim.
    touch("p2", "pointerup", 7, 195, 100);
    for (let i = 0; i < 300 && phase() === "playing"; i += 1) await run(3);
    expect(phase()).toBe("round-end");
    const states = [q("sb-p1")?.dataset.state, q("sb-p2")?.dataset.state].sort();
    expect(states).toEqual(["lost", "won"]);
    const lost = q("sb-p1")?.dataset.state === "lost" ? "p1" : "p2";
    expect(q(`sb-label-${lost}`)?.textContent).toBe("Over the rim");
    expect(app?.host.querySelector("[data-testid='sb-splash']")).not.toBeNull();
  });

  it("finishes a round when one seat just drives to the rim", async () => {
    await play("friend");
    drag("p1", 1, 40, 0);
    for (let i = 0; i < 200 && phase() === "playing"; i += 1) await run(3);
    expect(phase()).toBe("round-end");
    expect(q("sb-p1")?.dataset.state).toBe("lost");
    expect(q("sb-p2")?.dataset.state).toBe("won");
    expect(q("sb-label-p2")?.textContent).toBe("Still spinning!");
    expect(q("sb-pad-own-p1")?.getAttribute("class")).toContain("sb-pad--lit");
  });
});

describe("spinner bowl view: vs Bot", () => {
  it("leaves the top seat to the bot, which steers through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("sb-label-p2")?.textContent).toBe("Bot steers here");
    expect(q("sb-knob-p2")).toBeNull();
    const start = pos("sb-top-own-p2");
    await run(90);
    expect(pos("sb-top-own-p2")).not.toEqual(start);
    // The bot's top is the player's rival top, turned.
    expect(pos("sb-top-rival-p1").y).toBeCloseTo(-pos("sb-top-own-p2").y, 1);
    touch("p2", "pointerdown", 9, 195, 100);
    await settle();
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });
});

describe("spinner bowl view: reduced motion", () => {
  it("steers and bumps without dust, ripple or spin", async () => {
    await play("friend", null, true);
    expect(q("sb-p1")?.dataset.reduced).toBe("true");
    drag("p1", 1, 0, -40);
    drag("p2", 7, 0, -40);
    for (let i = 0; i < 60; i += 1) {
      await run(2);
      expect(q("sb-dust")).toBeNull();
    }
    const spin = app?.host.querySelector("[data-testid='sb-top-own-p1'] > g");
    expect(spin?.getAttribute("transform")).toBe("rotate(0)");
  });
});
