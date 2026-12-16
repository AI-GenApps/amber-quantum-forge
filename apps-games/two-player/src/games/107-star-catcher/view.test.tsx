import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  backIn,
  diamondAt,
  diamondPath,
  frameFor,
  pipsOf,
  scatter,
  starPath,
  stickToSteer,
  stunProgress,
  tailPath,
  toPixel,
} from "./field";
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

const at = (id: string): { x: number; y: number } => ({
  x: Number(q(id)?.dataset.x),
  y: Number(q(id)?.dataset.y),
});

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(107, "RP", {
    slug: "star-catcher",
    name: "Star Catcher",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "star-catcher", mode, level, seed: 5 });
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

describe("star catcher view: field maths", () => {
  it("fits the 100 by 160 field to the region and keeps space past the walls", () => {
    const frame = frameFor(REGION);
    expect(frame.scale).toBeCloseTo(380 / 160, 5);
    expect(frame.wide).toBeGreaterThan(100);
    expect(frame.left).toBeLessThan(0);
    expect(frame.top).toBeCloseTo(0, 5);
    expect(toPixel(frame, { x: 50, y: 80 })).toEqual({ x: 195, y: 190 });
    const narrow = frameFor({ width: 200, height: 380 });
    expect(narrow.scale).toBeCloseTo(2, 5);
    expect(narrow.top).toBeLessThan(0);
  });

  it("sends the stick with up as positive y and rounds it", () => {
    expect(stickToSteer({ x: 0.5, y: -1 })).toEqual({ x: 0.5, y: 1 });
    expect(stickToSteer({ x: 0.123456, y: 0.5 })).toEqual({ x: 0.12, y: -0.5 });
    expect(Object.is(stickToSteer({ x: 0, y: 0 }).y, 0)).toBe(true);
  });

  it("draws a five-point star, diamonds and a tail that trails the motion", () => {
    expect(starPath(10, 10, 5).match(/L/g)?.length).toBe(9);
    expect(diamondPath({ x: 1, y: 1 }, 1)).toBe("M1 0L1.65 1L1 2L0.35 1Z");
    const frame = frameFor(REGION);
    const stars = scatter(40);
    expect(stars).toHaveLength(40);
    expect(scatter(40)).toEqual(stars);
    const first = stars[0];
    if (!first) throw new Error("no diamonds");
    expect(diamondAt(first, frame, 0, false)).toEqual(diamondAt(first, frame, 999, true));
    expect(diamondAt(first, frame, 600, false).y).not.toBe(diamondAt(first, frame, 0, false).y);
    // Flying right: the tail's tip is to the left of the head.
    const tail = tailPath(50, 50, 45, 0);
    const tip = tail.split("L")[1]?.split(" ");
    expect(Number(tip?.[0])).toBeLessThan(45);
  });

  it("counts the swallowed comet's way back", () => {
    expect(backIn(90)).toBe(1.5);
    expect(backIn(1)).toBe(0.1);
    expect(stunProgress(90)).toBe(0);
    expect(stunProgress(45)).toBeCloseTo(0.5, 5);
    expect(pipsOf(3, 7).filter(Boolean)).toHaveLength(3);
  });
});

describe("star catcher view: vs Friend", () => {
  it("draws the field upright in both seats, each comet at the bottom of its own picture", async () => {
    await play("friend");
    expect(q("stars-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='stars-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(at("star-comet-own-p1")).toEqual({ x: 50, y: 130 });
    expect(at("star-comet-own-p2")).toEqual({ x: 50, y: 130 });
    expect(at("star-comet-rival-p1")).toEqual({ x: 50, y: 30 });
    expect(q("star-hole-0-p1")).not.toBeNull();
    expect(q("star-hole-1-p2")).not.toBeNull();
    expect(q("stars-label-p1")?.textContent).toBe("Drag to steer");
    expect(q("stars-pips-mine-p1")?.children).toHaveLength(7);
  });

  it("brings the star in with a fade and drifts the black holes", async () => {
    await play("friend");
    const hole = at("star-hole-0-p1");
    await run(50);
    expect(q("star-gold-p1")).not.toBeNull();
    expect(q("star-gold-p1")?.dataset.ready).toBe("false");
    await run(45);
    expect(q("star-gold-p1")?.dataset.ready).toBe("true");
    expect(at("star-hole-0-p1")).not.toEqual(hole);
  });

  it("steers seat 1's comet up its field and coasts to a stop on release", async () => {
    await play("friend");
    const start = at("star-comet-own-p1");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 250);
    await run(30);
    const moved = at("star-comet-own-p1");
    expect(moved.y).toBeLessThan(start.y - 5);
    expect(Math.abs(moved.x - start.x)).toBeLessThan(1);
    expect(q("stars-knob-p1")).not.toBeNull();
    // The knob leans the way the thumb dragged: up the screen, 36 px from where it landed.
    expect(Number(q("stars-knob-p1")?.getAttribute("cy"))).toBeCloseTo(300 - 36, 0);
    expect(q("stars-label-p1")?.textContent).toBe("");
    // The rival's copy of that comet is the half-turned picture, upside down.
    expect(at("star-comet-rival-p2").y).toBeCloseTo(160 - moved.y, 0);
    touch("p1", "pointerup", 1, 195, 250);
    await run(40);
    const stopped = at("star-comet-own-p1");
    await run(20);
    expect(at("star-comet-own-p1")).toEqual(stopped);
    expect(q("stars-knob-p1")).toBeNull();
  });

  it("steers seat 2 in its own turned frame while seat 1 steers at the same time", async () => {
    await play("friend");
    const a = at("star-comet-own-p1");
    const b = at("star-comet-own-p2");
    // The top seat's zone is turned: a drag down the screen is "up" in its own frame.
    touch("p2", "pointerdown", 7, 195, 100);
    touch("p1", "pointerdown", 8, 195, 300);
    touch("p2", "pointermove", 7, 195, 150);
    touch("p1", "pointermove", 8, 160, 250);
    await run(30);
    expect(at("star-comet-own-p2").y).toBeLessThan(b.y - 5);
    expect(Math.abs(at("star-comet-own-p2").x - b.x)).toBeLessThan(1);
    expect(at("star-comet-own-p1").y).toBeLessThan(a.y - 3);
    expect(at("star-comet-own-p1").x).toBeLessThan(a.x - 3);
  });

  it("follows one finger per seat and ignores a second", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointerdown", 2, 100, 300);
    touch("p1", "pointermove", 2, 100, 250);
    await run(30);
    expect(at("star-comet-own-p1")).toEqual({ x: 50, y: 130 });
    touch("p1", "pointermove", 1, 195, 250);
    await run(20);
    expect(at("star-comet-own-p1").y).toBeLessThan(125);
  });

  it("swallows a comet that flies into a black hole: it loses a star view, is out and comes back", async () => {
    await play("friend");
    let stunned = false;
    touch("p1", "pointerdown", 1, 195, 300);
    for (let i = 0; i < 160 && !stunned; i += 1) {
      const me = at("star-comet-own-p1");
      const hole = at("star-hole-0-p1");
      const dx = hole.x - me.x;
      const dy = hole.y - me.y;
      const length = Math.hypot(dx, dy) || 1;
      touch("p1", "pointermove", 1, 195 + (dx / length) * 50, 300 + (dy / length) * 50);
      await run(6);
      stunned = Number(q("star-comet-own-p1")?.dataset.stun) > 0;
    }
    expect(stunned).toBe(true);
    expect(q("stars-label-p1")?.textContent).toMatch(/^Back in /);
    expect(app?.host.querySelector("[data-testid='star-comet-own-p1'] .star-puff")).not.toBeNull();
    touch("p1", "pointerup", 1, 195, 300);
    await run(100);
    expect(Number(q("star-comet-own-p1")?.dataset.stun)).toBe(0);
    expect(Number(q("star-comet-own-p1")?.dataset.immune)).toBeGreaterThan(0);
    expect(
      app?.host.querySelector("[data-testid='star-comet-own-p1'] .star-immune"),
    ).not.toBeNull();
  });

  it("catches the star: the closer comet scores and both seats show the count", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 300);
    let caught = false;
    for (let i = 0; i < 200 && !caught; i += 1) {
      const star = q("star-gold-p1");
      if (star) {
        const me = at("star-comet-own-p1");
        const dx = Number(star.dataset.x) - me.x;
        const dy = Number(star.dataset.y) - me.y;
        const length = Math.hypot(dx, dy) || 1;
        touch("p1", "pointermove", 1, 195 + (dx / length) * 50, 300 + (dy / length) * 50);
      }
      await run(6);
      caught = Number(q("stars-p1")?.dataset.starsMine) > 0;
      if (Number(q("stars-p1")?.dataset.starsRival) > 0) break;
    }
    const mine = Number(q("stars-p1")?.dataset.starsMine);
    const rival = Number(q("stars-p1")?.dataset.starsRival);
    expect(mine + rival).toBeGreaterThan(0);
    expect(Number(q("stars-p2")?.dataset.starsRival)).toBe(mine);
    expect(Number(q("stars-p2")?.dataset.starsMine)).toBe(rival);
    expect(q("stars-pips-mine-p1")?.querySelectorAll(".stars__pip--full")).toHaveLength(mine);
    expect(app?.audioPlayed.length).toBeGreaterThan(0);
  });
});

describe("star catcher view: vs Bot", () => {
  it("leaves the top seat to the bot, which steers through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("stars-label-p2")?.textContent).toBe("Bot flies here");
    const start = at("star-comet-own-p2");
    await run(180);
    expect(at("star-comet-own-p2")).not.toEqual(start);
    touch("p2", "pointerdown", 9, 195, 100);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(q("stars-knob-p2")).toBeNull();
  });

  it("still lets the human seat steer", async () => {
    await play("bot", 1);
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 250);
    await run(30);
    expect(at("star-comet-own-p1").y).toBeLessThan(120);
  });
});

describe("star catcher view: reduced motion", () => {
  it("plays the same field without drift, spin or pulse", async () => {
    await play("friend", null, true);
    expect(q("stars-p1")?.dataset.reduced).toBe("true");
    const first = app?.host
      .querySelector("[data-testid='stars-p1'] .star-diamonds path")
      ?.getAttribute("d");
    await run(60);
    expect(
      app?.host.querySelector("[data-testid='stars-p1'] .star-diamonds path")?.getAttribute("d"),
    ).toBe(first);
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 250);
    await run(30);
    expect(at("star-comet-own-p1").y).toBeLessThan(120);
  });

  it("drifts the diamonds when motion is allowed", async () => {
    await play("friend");
    const first = app?.host
      .querySelector("[data-testid='stars-p1'] .star-diamonds path")
      ?.getAttribute("d");
    await run(60);
    expect(
      app?.host.querySelector("[data-testid='stars-p1'] .star-diamonds path")?.getAttribute("d"),
    ).not.toBe(first);
  });
});
