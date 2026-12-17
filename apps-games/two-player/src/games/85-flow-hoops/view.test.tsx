import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import {
  age,
  alive,
  captionFor,
  type Fx,
  fxBetween,
  hitSide,
  layoutFor,
  progressOf,
  streakPath,
  streakX,
} from "./layout";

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

/** Where the seat's own frame point lands on the raw screen of that seat's zone (the top one is turned). */
const raw = (seat: Seat, x: number, y: number): { x: number; y: number } =>
  seat === "p1" ? { x, y } : { x: REGION.width - x, y: REGION.height - y };
const tap = (seat: Seat, id: number, x: number, y: number): void => {
  const at = raw(seat, x, y);
  touch(seat, "pointerdown", id, at.x, at.y);
  touch(seat, "pointerup", id, at.x, at.y);
};
const LEFT = { x: 105, y: 315 };
const RIGHT = { x: 285, y: 315 };

const ball = (id: string): { x: number; y: number } | null => {
  const el = q(id);
  return el ? { x: Number(el.dataset.x), y: Number(el.dataset.y) } : null;
};
const num = (id: string, key: string): number => Number(q(id)?.dataset[key]);

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(85, "RP", {
    slug: "flow-hoops",
    name: "Flow Hoops",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "flow-hoops", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(185);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

describe("flow hoops view: layout maths", () => {
  const layout = layoutFor(REGION);

  it("fits a big tank, a shelf, a small rival tank and two buttons into one region", () => {
    expect(layout.tank.scale).toBeGreaterThan(2);
    expect(layout.tank.x + 100 * layout.tank.scale).toBeLessThanOrEqual(REGION.width);
    expect(layout.mini.scale).toBeLessThan(layout.tank.scale / 3);
    expect(layout.mini.x + 100 * layout.mini.scale).toBeLessThan(REGION.width);
    expect(layout.controlsTop).toBeGreaterThan(layout.tank.y + 80 * layout.tank.scale);
    expect(layout.buttons.left.cx).toBeLessThan(layout.buttons.right.cx);
    for (const side of ["left", "right"] as const) {
      const disc = layout.buttons[side];
      expect(disc.cy - disc.r).toBeGreaterThanOrEqual(layout.controlsTop);
      expect(disc.cy + disc.r).toBeLessThanOrEqual(REGION.height);
    }
    const small = layoutFor({ width: 200, height: 260 });
    expect(small.tank.scale).toBeGreaterThanOrEqual(0.8);
  });

  it("presses the left or right button from the control strip only", () => {
    expect(hitSide(layout, { x: 40, y: 315 })).toBe("left");
    expect(hitSide(layout, { x: 350, y: 315 })).toBe("right");
    expect(hitSide(layout, { x: 40, y: 100 })).toBeNull();
    expect(hitSide(layout, { x: -4, y: 315 })).toBeNull();
    expect(hitSide(layout, { x: 40, y: 400 })).toBeNull();
  });

  it("ages effects and drops the ones that are over", () => {
    const fx: Fx = { kind: "ripple", born: 100, x: 1, y: 1 };
    const splash: Fx = { kind: "splash", born: 100, x: 1, y: 1 };
    expect(age(fx, 100)).toBe(0);
    expect(age(fx, 112)).toBeCloseTo(0.5, 5);
    expect(age(fx, 500)).toBe(1);
    expect(alive([fx, splash], 110)).toHaveLength(2);
    expect(alive([fx, splash], 125)).toEqual([splash]);
    expect(alive([fx, splash], 140)).toEqual([]);
  });

  it("makes a ripple per push and a splash per scored ball", () => {
    const tank = (cooldown: { left: number; right: number }, count: number) => ({
      ball: { x: 30, y: 60, vx: 0, vy: 0 },
      waiting: 4,
      cooldown,
      count,
      events: [],
    });
    const view = (
      cooldown: { left: number; right: number },
      count: number,
      tick: number,
    ): Parameters<typeof fxBetween>[0] =>
      ({ tick, me: tank(cooldown, count) }) as unknown as Parameters<typeof fxBetween>[0];
    const idle = view({ left: 0, right: 0 }, 0, 10);
    expect(fxBetween(idle, view({ left: 7, right: 0 }, 0, 11))).toEqual([
      { kind: "ripple", born: 11, x: 30, y: 60 },
    ]);
    expect(fxBetween(idle, view({ left: 7, right: 7 }, 0, 11))).toHaveLength(2);
    expect(
      fxBetween(view({ left: 7, right: 0 }, 0, 11), view({ left: 6, right: 0 }, 0, 12)),
    ).toEqual([]);
    expect(fxBetween(idle, view({ left: 0, right: 0 }, 1, 11))).toEqual([
      { kind: "splash", born: 11, x: 50, y: 36 },
    ]);
  });

  it("drifts the streaks with the current and words the line under the buttons", () => {
    expect(streakX(10, 6, 0)).toBe(10);
    expect(streakX(10, 6, 100)).toBeCloseTo(70, 5);
    expect(streakX(10, -6, 100)).toBeCloseTo(50, 5);
    expect(streakX(10, -6, 300)).toBeGreaterThanOrEqual(0);
    expect(streakPath(10, 5, 6)).toContain("h7");
    expect(streakPath(10, 5, -6)).toContain("h-7");
    expect(progressOf(3, 15)).toBeCloseTo(0.2, 5);
    expect(progressOf(40, 15)).toBe(1);
    const view = (patch: object) =>
      ({ you: "p1", result: null, ...patch }) as Parameters<typeof captionFor>[0];
    expect(captionFor(view({}), "playing", true).text).toBe("Bot taps here");
    expect(captionFor(view({}), "countdown", false).text).toBe("Get ready");
    expect(captionFor(view({ result: "p1" }), "round-end", false).tone).toBe("go");
    expect(captionFor(view({ result: "p2" }), "round-end", false).tone).toBe("warn");
    expect(captionFor(view({ result: "draw" }), "round-end", false).text).toMatch(/drawn/);
  });
});

describe("flow hoops view: vs Friend", () => {
  it("draws each seat's own tank big and the rival's small, both on the same seeded stream", async () => {
    await play("friend");
    expect(q("fh-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='fh-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("fh-tank-p1")).not.toBeNull();
    expect(q("fh-rival-tank-p1")).not.toBeNull();
    expect(q("fh-btn-left-p1")?.dataset.side).toBe("left");
    expect(q("fh-btn-right-p2")?.dataset.side).toBe("right");
    expect(q("fh-shelf-p1")?.querySelectorAll(".fh-ball")).toHaveLength(4);
    expect(ball("fh-tank-p1-ball")?.x).toBe(ball("fh-tank-p2-ball")?.x);
    expect(ball("fh-tank-p1-ball")?.x).toBe(ball("fh-rival-tank-p2-ball")?.x);
    expect(q("fh-count-p1")?.textContent).toBe("0/ 15");
    expect(q("fh-caption-p1")?.textContent).toBe("Tap to push the ball through the hoop");
    expect(num("fh-p1", "current")).toBe(num("fh-p2", "current"));
  });

  it("pushes the ball up and to the right on the left button, up and to the left on the right", async () => {
    await play("friend");
    const start = ball("fh-tank-p1-ball");
    if (!start) throw new Error("no ball");
    tap("p1", 1, LEFT.x, LEFT.y);
    await run(3);
    expect(q("fh-tank-p1-ripple")).not.toBeNull();
    await run(5);
    const afterLeft = ball("fh-tank-p1-ball");
    expect(afterLeft?.y).toBeLessThan(start.y - 1);
    expect(afterLeft?.x).toBeGreaterThan(start.x + 0.5);
    // The other seat's own tank is not touched, and shows the same push in the rival's small tank.
    expect(ball("fh-tank-p2-ball")?.y).toBeGreaterThan(start.y - 0.5);
    expect(ball("fh-rival-tank-p2-ball")?.y).toBeLessThan(start.y - 1);
    await run(20);
    const before = num("fh-tank-p1-ball", "vx");
    tap("p1", 2, RIGHT.x, RIGHT.y);
    await run(2);
    expect(num("fh-tank-p1-ball", "vx")).toBeLessThan(before - 5);
    expect(app?.audioPlayed.length).toBeGreaterThan(0);
  });

  it("reads seat 2's buttons in its own turned frame", async () => {
    await play("friend");
    const start = ball("fh-tank-p2-ball");
    if (!start) throw new Error("no ball");
    // Its own left button sits at the screen's top right; a push still sends the ball to its own right.
    tap("p2", 7, LEFT.x, LEFT.y);
    await run(8);
    expect(ball("fh-tank-p2-ball")?.x).toBeGreaterThan(start.x + 0.5);
    expect(ball("fh-tank-p2-ball")?.y).toBeLessThan(start.y - 1);
    expect(ball("fh-rival-tank-p1-ball")).toEqual(ball("fh-tank-p2-ball"));
  });

  it("ignores touches above the buttons and shows a pressed button while it cools down", async () => {
    await play("friend");
    const start = ball("fh-tank-p1-ball");
    tap("p1", 1, 195, 100);
    await run(4);
    expect(q("fh-btn-left-p1")?.dataset.down).toBe("false");
    expect(q("fh-btn-right-p1")?.dataset.down).toBe("false");
    expect(ball("fh-tank-p1-ball")?.x).toBeCloseTo(start?.x ?? 0, 0);
    tap("p1", 2, LEFT.x, LEFT.y);
    await run(2);
    expect(q("fh-btn-left-p1")?.dataset.down).toBe("true");
    expect(q("fh-btn-right-p1")?.dataset.down).toBe("false");
    await run(12);
    expect(q("fh-btn-left-p1")?.dataset.down).toBe("false");
  });

  it("takes both buttons at once and adds the two pushes", async () => {
    await play("friend");
    const start = ball("fh-tank-p1-ball");
    if (!start) throw new Error("no ball");
    touch("p1", "pointerdown", 1, LEFT.x, LEFT.y);
    touch("p1", "pointerdown", 2, RIGHT.x, RIGHT.y);
    await run(2);
    expect(q("fh-btn-left-p1")?.dataset.down).toBe("true");
    expect(q("fh-btn-right-p1")?.dataset.down).toBe("true");
    await run(6);
    const both = ball("fh-tank-p1-ball");
    // Sideways parts cancel, upward parts add: more height than one push, no sideways travel.
    expect(both?.y).toBeLessThan(start.y - 3);
    expect(Math.abs((both?.x ?? 0) - start.x)).toBeLessThan(1);
  });

  it("scores a ball a human steers up through the hoop", async () => {
    await play("friend");
    let tapped = 0;
    for (let i = 0; i < 400 && num("fh-p1", "countMine") === 0; i += 1) {
      const b = ball("fh-tank-p1-ball");
      if (b) {
        const side = b.x < 50 ? LEFT : RIGHT;
        tap("p1", 100 + i, side.x, side.y);
        tapped += 1;
      }
      await run(8);
    }
    expect(tapped).toBeGreaterThan(0);
    expect(num("fh-p1", "countMine")).toBeGreaterThan(0);
    expect(q("fh-count-p1")?.textContent).toBe(`${num("fh-p1", "countMine")}/ 15`);
    expect(num("fh-p2", "countRival")).toBe(num("fh-p1", "countMine"));
    expect(q("fh-rival-count-p2")?.textContent).toBe(`${num("fh-p1", "countMine")}/ 15`);
    const bar = q("fh-bar-p1")?.querySelector("i")?.style.width;
    expect(Number.parseFloat(bar ?? "0")).toBeGreaterThan(0);
  });
});

describe("flow hoops view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("leaves the top seat to a level %i bot that taps through the core", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("fh-caption-p2")?.textContent).toBe("Bot taps here");
    const start = ball("fh-tank-p2-ball");
    await run(120);
    expect(ball("fh-tank-p2-ball")).not.toEqual(start);
    touch("p2", "pointerdown", 9, 100, 60);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });

  it("splashes when the bot's ball goes through the hoop", async () => {
    await play("bot", 3);
    let splashed = false;
    for (let i = 0; i < 400 && !splashed; i += 1) {
      await run(6);
      splashed = q("fh-tank-p2-splash") !== null;
    }
    expect(splashed).toBe(true);
    expect(num("fh-p2", "countMine")).toBeGreaterThan(0);
    expect(q("fh-rival-count-p1")?.textContent).toBe(`${num("fh-p2", "countMine")}/ 15`);
  });

  it("still lets the human seat push", async () => {
    await play("bot", 1);
    const start = ball("fh-tank-p1-ball");
    tap("p1", 1, LEFT.x, LEFT.y);
    await run(8);
    expect(ball("fh-tank-p1-ball")?.y).toBeLessThan((start?.y ?? 0) - 1);
  });
});

describe("flow hoops view: reduced motion", () => {
  const streak = () =>
    app?.host.querySelector("[data-testid='fh-tank-p1'] .fh-streak")?.getAttribute("d");

  it("keeps the water still: no drifting streaks, a fixed ripple", async () => {
    await play("friend", null, true);
    expect(q("fh-p1")?.dataset.reduced).toBe("true");
    const first = streak();
    tap("p1", 1, LEFT.x, LEFT.y);
    await run(50);
    expect(streak()).toBe(first);
    expect(ball("fh-tank-p1-ball")).not.toBeNull();
  });

  it("drifts the streaks with the current when motion is allowed", async () => {
    await play("friend");
    const first = streak();
    await run(50);
    expect(streak()).not.toBe(first);
  });
});
