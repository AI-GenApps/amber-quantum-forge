import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  frameFor,
  ghostAt,
  hexPath,
  reloadShare,
  rockPath,
  sideOf,
  sinceHit,
  sinceShot,
  toPixel,
} from "./field";
import game, { wantsOneStick } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
  Reflect.deleteProperty(navigator, "maxTouchPoints");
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
const pos = (id: string): { x: number; y: number } => ({
  x: Number(q(id)?.dataset.x),
  y: Number(q(id)?.dataset.y),
});
const shells = (seat: Seat): number =>
  app?.host.querySelectorAll(`[data-testid^='tank-shell-'][data-testid$='-${seat}']`).length ?? 0;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  systemReduced = false,
  warmUp = 200,
): Promise<Harness> => {
  const entry = makeEntry(40, "RP", {
    slug: "tank-duel",
    name: "Tank Duel",
    minTouchPoints: 4,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(systemReduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "tank-duel", mode, level, seed: 7 });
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

describe("tank duel view: arena maths", () => {
  it("fits the 100 by 160 arena to the region and keeps space around it", () => {
    const frame = frameFor(REGION);
    expect(frame.scale).toBeCloseTo(380 / 160, 5);
    expect(frame.left).toBeLessThan(0);
    expect(toPixel(frame, { x: 0, y: 0 }).y).toBeCloseTo(0, 5);
    expect(toPixel(frame, { x: 100, y: 160 }).y).toBeCloseTo(380, 5);
  });

  it("reads the left half as the move stick and the right half as the aim stick", () => {
    expect(sideOf(50, 390, false)).toBe("move");
    expect(sideOf(300, 390, false)).toBe("aim");
    expect(sideOf(300, 390, true)).toBe("move");
    expect(ghostAt("move", REGION, false).x).toBeLessThan(ghostAt("aim", REGION, false).x);
  });

  it("measures the reload and the freshness of a shot and a hit", () => {
    expect(reloadShare(0)).toBe(1);
    expect(reloadShare(48)).toBe(0);
    expect(sinceShot(47)).toBe(1);
    expect(sinceShot(10)).toBeNull();
    expect(sinceShot(0)).toBeNull();
    expect(sinceHit(59)).toBe(1);
    expect(sinceHit(10)).toBeNull();
  });

  it("draws rocks and pads as closed outlines", () => {
    expect(rockPath({ x: 10, y: 10, r: 5 })).toMatch(/^M.*Z$/);
    expect(hexPath(0, 0, 4).split("L")).toHaveLength(6);
  });

  it("falls back to one stick only when the device reports 1 to 3 touch points", () => {
    expect(wantsOneStick()).toBe(false);
    Object.defineProperty(navigator, "maxTouchPoints", { value: 2, configurable: true });
    expect(wantsOneStick()).toBe(true);
    Object.defineProperty(navigator, "maxTouchPoints", { value: 5, configurable: true });
    expect(wantsOneStick()).toBe(false);
  });
});

describe("tank duel view: vs Friend", () => {
  it("draws the arena in both seats, the top seat turned half a turn", async () => {
    await play("friend");
    expect(q("tank-p1")).not.toBeNull();
    expect(q("tank-p2")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='tank-p2']"),
    ).not.toBeNull();
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(q("tank-p1")?.dataset.onestick).toBe("false");
    // Each seat sees its own tank low and the rival's high.
    expect(pos("tank-own-p1").y).toBeGreaterThan(110);
    expect(pos("tank-own-p2").y).toBeGreaterThan(110);
    expect(pos("tank-rival-p1").y).toBeLessThan(50);
    expect(q("tank-arena")).not.toBeNull();
    expect(q("tank-stick-move-p1")?.dataset.held).toBe("false");
    expect(q("tank-stick-aim-p1")?.dataset.held).toBe("false");
  });

  it("drives each tank with its own move stick, two thumbs at once", async () => {
    await play("friend");
    const homeP1 = pos("tank-own-p1");
    const homeP2 = pos("tank-own-p2");
    // Seat 1 pushes its stick up (toward the middle), seat 2 pushes to its own right (the seat
    // zone turns client points half a turn, so its own left half is the right of the screen).
    touch("p1", "pointerdown", 1, 80, 300);
    touch("p1", "pointermove", 1, 80, 250);
    touch("p2", "pointerdown", 2, 310, 80);
    touch("p2", "pointermove", 2, 260, 80);
    await run(30);
    const p1 = pos("tank-own-p1");
    const p2 = pos("tank-own-p2");
    expect(p1.y).toBeLessThan(homeP1.y - 8);
    expect(Math.abs(p1.x - homeP1.x)).toBeLessThan(3);
    expect(p2.x).toBeGreaterThan(homeP2.x + 8);
    expect(q("tank-stick-move-p1")?.dataset.held).toBe("true");
    // Seat 1 sees seat 2's tank where seat 2 drove it, turned into seat 1's frame.
    expect(pos("tank-rival-p1").x).toBeLessThan(50 - 8);
    touch("p1", "pointerup", 1, 80, 250);
    await settle();
    expect(q("tank-stick-move-p1")?.dataset.held).toBe("false");
  });

  it("fires shells while the aim stick is held, turning the barrel toward it", async () => {
    await play("friend");
    expect(shells("p1")).toBe(0);
    // A thumb on the right half pulling up: far enough for full deflection.
    touch("p1", "pointerdown", 3, 300, 300);
    touch("p1", "pointermove", 3, 300, 255);
    await run(10);
    expect(shells("p1")).toBeGreaterThan(0);
    expect(q("tank-stick-aim-p1")?.dataset.held).toBe("true");
    // Letting go stops the fire: the reload finishes and no new shell leaves.
    touch("p1", "pointerup", 3, 300, 255);
    await run(200);
    expect(shells("p1")).toBe(0);
  });

  it("keeps a thumb that went down during the countdown steering once play starts", async () => {
    await play("friend", null, false, 10);
    expect(q("match")?.getAttribute("data-phase")).toBe("countdown");
    const home = pos("tank-own-p1");
    touch("p1", "pointerdown", 4, 80, 300);
    touch("p1", "pointermove", 4, 80, 250);
    // Effects flush after a frame, so let the phase change land before the steps that follow.
    await run(175);
    await run(5);
    await run(60);
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(pos("tank-own-p1").y).toBeLessThan(home.y - 8);
  });

  it("ignores a second thumb on the same stick", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 60, 300);
    touch("p1", "pointerdown", 2, 120, 300);
    touch("p1", "pointermove", 2, 120, 250);
    await run(30);
    expect(pos("tank-own-p1").y).toBeGreaterThan(139);
  });
});

describe("tank duel view: vs Bot", () => {
  it.each([1, 2, 3] as const)("plays against the level %i bot without touches", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(q("tank-label-p2")?.textContent).toBe("Bot drives here");
    const before = pos("tank-rival-p1");
    touch("p1", "pointerdown", 1, 80, 300);
    touch("p1", "pointermove", 1, 80, 270);
    await run(120);
    const after = pos("tank-rival-p1");
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(1);
    expect(pos("tank-own-p1").y).toBeLessThan(138);
  });

  it("takes no touches in the bot's seat", async () => {
    await play("bot", 2);
    const before = pos("tank-own-p2");
    touch("p2", "pointerdown", 9, 80, 300);
    touch("p2", "pointermove", 9, 80, 250);
    await run(2);
    expect(q("tank-stick-move-p2")?.dataset.held).toBe("false");
    expect(Math.abs(pos("tank-own-p2").x - before.x)).toBeLessThan(5);
  });
});

describe("tank duel view: one-stick fallback", () => {
  it("shows only the move stick, drives with a thumb anywhere and aims the turret itself", async () => {
    Object.defineProperty(navigator, "maxTouchPoints", { value: 2, configurable: true });
    await play("friend");
    expect(q("tank-p1")?.dataset.onestick).toBe("true");
    expect(q("tank-stick-aim-p1")).toBeNull();
    expect(q("tank-label-p1")?.textContent).toMatch(/turret aims itself/);
    const home = pos("tank-own-p1");
    // A thumb on the right half is still the move stick.
    touch("p1", "pointerdown", 1, 300, 300);
    touch("p1", "pointermove", 1, 300, 250);
    await run(30);
    expect(q("tank-stick-move-p1")?.dataset.held).toBe("true");
    expect(pos("tank-own-p1").y).toBeLessThan(home.y - 8);
  });
});

describe("tank duel view: reduced motion", () => {
  it("marks the view and stops the hit blink", async () => {
    await play("friend", null, true);
    expect(q("tank-p1")?.dataset.reduced).toBe("true");
    expect(q("tank-own-p1")?.getAttribute("opacity")).toBe("1");
  });
});
