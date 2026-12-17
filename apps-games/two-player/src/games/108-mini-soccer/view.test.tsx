import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  captionFor,
  clockText,
  frameFor,
  headingOf,
  netLines,
  secondsLeft,
  stickToSteer,
  toPixel,
} from "./frame";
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
  const entry = makeEntry(108, "RP", {
    slug: "mini-soccer",
    name: "Mini Soccer",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "mini-soccer", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(190);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

describe("mini soccer view: pitch maths", () => {
  it("fits the pitch and both net pockets to the region", () => {
    const frame = frameFor(REGION);
    expect(frame.scale).toBeCloseTo(380 / 196, 5);
    expect(frame.top).toBeCloseTo(-8, 5);
    expect(frame.left).toBeLessThan(0);
    const mid = toPixel(frame, { x: 50, y: 90 });
    expect(mid.x).toBeCloseTo(195, 3);
    expect(mid.y).toBeCloseTo(190, 3);
  });

  it("sends the stick with up as positive y and rounds it", () => {
    expect(stickToSteer({ x: 0.5, y: -1 })).toEqual({ x: 0.5, y: 1 });
    expect(stickToSteer({ x: 0.123456, y: 0.5 })).toEqual({ x: 0.12, y: -0.5 });
    expect(Object.is(stickToSteer({ x: 0, y: 0 }).y, 0)).toBe(true);
  });

  it("keeps the last heading while a player is still, and writes the clock", () => {
    expect(headingOf(0, 10, 0)).toBeCloseTo(Math.PI / 2, 5);
    expect(headingOf(1, 1, 2.5)).toBe(2.5);
    expect(secondsLeft(89.2)).toBe(90);
    expect(secondsLeft(-3)).toBe(0);
    expect(clockText(90)).toBe("1:30");
    expect(clockText(9.1)).toBe("0:10");
    expect(netLines(0, 0, 10, 5, 2.5)).toHaveLength(3 + 1);
  });

  it("words the line under the pitch for kick-off, a goal, a bot seat and the result", () => {
    const view = (patch: object) =>
      ({
        ended: false,
        paused: false,
        overtime: false,
        goals: { own: 0, rival: 0 },
        ...patch,
      }) as Parameters<typeof captionFor>[0];
    expect(captionFor(view({}), "playing", false).text).toMatch(/^Drag to run/);
    expect(captionFor(view({}), "countdown", false).text).toBe("Get ready");
    expect(captionFor(view({ paused: true }), "playing", false).text).toBe("Goal! Kick-off next");
    expect(captionFor(view({}), "playing", true).text).toBe("Bot runs here");
    expect(captionFor(view({ overtime: true }), "playing", false).text).toMatch(/Golden goal/);
    expect(captionFor(view({ ended: true, goals: { own: 2, rival: 1 } }), "x", false).tone).toBe(
      "go",
    );
    expect(captionFor(view({ ended: true, goals: { own: 0, rival: 1 } }), "x", false).tone).toBe(
      "warn",
    );
    expect(captionFor(view({ ended: true }), "x", false).text).toMatch(/draw/);
  });
});

describe("mini soccer view: vs Friend", () => {
  it("draws the pitch upright in both seats, each team starting on its own bottom half", async () => {
    await play("friend");
    expect(q("sc-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='sc-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(at("sc-player-own-p1").x).toBeCloseTo(50, 0);
    expect(at("sc-player-own-p1").y).toBeCloseTo(130, 0);
    expect(at("sc-player-own-p2").y).toBeCloseTo(130, 0);
    expect(at("sc-player-rival-p1").y).toBeCloseTo(50, 0);
    expect(at("sc-keeper-own-p1").y).toBeGreaterThan(165);
    expect(at("sc-keeper-rival-p1").y).toBeLessThan(15);
    // The two pictures are the same pitch half a turn apart.
    expect(at("sc-ball-p1").x + at("sc-ball-p2").x).toBeCloseTo(100, 1);
    expect(at("sc-ball-p1").y + at("sc-ball-p2").y).toBeCloseTo(180, 1);
    expect(q("sc-clock-p1")?.textContent).toBe("1:30");
    expect(q("sc-goals-mine-p1")?.dataset.goals).toBe("0");
    expect(q("sc-caption-p1")?.textContent).toMatch(/^Drag to run/);
  });

  it("runs seat 1 up its half and the rival's copy mirrors it", async () => {
    await play("friend");
    const start = at("sc-player-own-p1");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 264);
    await run(30);
    const moved = at("sc-player-own-p1");
    expect(moved.y).toBeLessThan(start.y - 10);
    expect(Math.abs(moved.x - start.x)).toBeLessThan(1);
    expect(Number(q("sc-knob-p1")?.getAttribute("cy"))).toBeCloseTo(300 - 36, 0);
    expect(at("sc-player-rival-p2").y).toBeCloseTo(180 - moved.y, 0);
    expect(at("sc-player-rival-p2").x).toBeCloseTo(100 - moved.x, 0);
    touch("p1", "pointerup", 1, 195, 264);
    await run(40);
    const stopped = at("sc-player-own-p1");
    await run(20);
    expect(at("sc-player-own-p1")).toEqual(stopped);
    expect(q("sc-knob-p1")).toBeNull();
  });

  it("reads seat 2's stick in its own turned frame while seat 1 runs sideways", async () => {
    await play("friend");
    const a = at("sc-player-own-p1");
    const b = at("sc-player-own-p2");
    // The top zone is turned: a drag down the screen is "up" in the seat's own frame.
    touch("p2", "pointerdown", 7, 195, 100);
    touch("p1", "pointerdown", 8, 195, 300);
    touch("p2", "pointermove", 7, 195, 136);
    touch("p1", "pointermove", 8, 159, 300);
    await run(30);
    expect(at("sc-player-own-p2").y).toBeLessThan(b.y - 10);
    expect(Math.abs(at("sc-player-own-p2").x - b.x)).toBeLessThan(1);
    expect(at("sc-player-own-p1").x).toBeLessThan(a.x - 10);
  });

  it("ignores a second finger in the same seat", async () => {
    await play("friend");
    const start = at("sc-player-own-p1");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointerdown", 2, 300, 300);
    touch("p1", "pointermove", 2, 300, 264);
    await run(20);
    expect(Math.abs(at("sc-player-own-p1").x - start.x)).toBeLessThan(1);
    expect(at("sc-player-own-p1").y).toBeCloseTo(start.y, 0);
  });

  it("counts the clock down while play runs", async () => {
    await play("friend");
    await run(620);
    expect(q("sc-clock-p1")?.textContent).toBe("1:20");
    expect(q("sc-clock-p2")?.textContent).toBe(q("sc-clock-p1")?.textContent);
  });

  it("ends level after the golden goal and says so in both seats", async () => {
    await play("friend");
    await run(5400 - 10);
    expect(q("sc-clock-p1")?.textContent).toBe("Golden goal");
    expect(q("sc-caption-p1")?.textContent).toMatch(/Golden goal/);
    await run(1220);
    expect(q("sc-caption-p1")?.textContent).toMatch(/draw/);
    expect(q("sc-caption-p2")?.textContent).toMatch(/draw/);
  }, 60_000);
});

describe("mini soccer view: vs Bot", () => {
  it.each([1, 2, 3] as const)("leaves the top seat to a level %i bot", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("sc-caption-p2")?.textContent).toBe("Bot runs here");
    const start = at("sc-player-own-p2");
    await run(240);
    expect(at("sc-player-own-p2")).not.toEqual(start);
    touch("p2", "pointerdown", 9, 195, 100);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(q("sc-knob-p2")).toBeNull();
  });

  it("still lets the human seat run", async () => {
    await play("bot", 1);
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 264);
    await run(30);
    expect(at("sc-player-own-p1").y).toBeLessThan(120);
  });
});

describe("mini soccer view: reduced motion", () => {
  it("plays the same pitch without the rolling ball", async () => {
    await play("friend", null, true);
    expect(q("sc-p1")?.dataset.reduced).toBe("true");
    const patch = () =>
      q("sc-ball-p1")
        ?.querySelector("g")
        ?.getAttribute("transform")
        ?.replace(/^translate\([^)]*\) /, "");
    const first = patch();
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 264);
    await run(40);
    expect(patch()).toBe(first);
    expect(at("sc-player-own-p1").y).toBeLessThan(125);
  });

  it("rolls the ball patch with its travel when motion is allowed", async () => {
    await play("bot", 3);
    const patch = () =>
      q("sc-ball-p1")
        ?.querySelector("g")
        ?.getAttribute("transform")
        ?.replace(/^translate\([^)]*\) /, "");
    const first = patch();
    await run(400);
    expect(patch()).not.toBe(first);
  });
});
