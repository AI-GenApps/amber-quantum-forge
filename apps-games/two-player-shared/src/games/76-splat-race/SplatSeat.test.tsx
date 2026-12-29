import { COLOURS, type SplatView } from "@web-games/two-player-core/games/76-splat-race";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { frameFor, paintPaths, percent, secondsOf, toSeatFrame } from "./board";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const REGION = { width: 390, height: 380 };

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const zone = (seat: "p1" | "p2"): HTMLElement => {
  const el = q(`zone-${seat}`);
  if (!el) throw new Error(`no zone for ${seat}`);
  el.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return el;
};

const touch = (
  seat: "p1" | "p2",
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

const roller = (id: string): { x: number; y: number } => ({
  x: Number(q(id)?.dataset.x),
  y: Number(q(id)?.dataset.y),
});

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(76, "RT", {
    slug: "splat-race",
    name: "Splat Race",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "splat-race", mode, level, seed: 4 });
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

describe("splat race view: board maths", () => {
  it("shows at least a seat's own half of the board, upright", () => {
    const frame = frameFor({ width: 390, height: 380 });
    expect(frame.rows).toBeGreaterThanOrEqual(21);
    expect(frame.top + frame.rows).toBeCloseTo(42);
    expect(frameFor({ width: 390, height: 1000 }).rows).toBeLessThanOrEqual(42);
  });

  it("turns the board half a turn for seat 2", () => {
    expect(toSeatFrame("p1", { x: 3, y: 5 })).toEqual({ x: 3, y: 5 });
    expect(toSeatFrame("p2", { x: 3, y: 5 })).toEqual({ x: 21, y: 37 });
  });

  it("draws painted cells as runs of rectangles, in the seat's frame", () => {
    const board = new Uint8Array(24 * 42);
    const stamp = new Uint16Array(24 * 42);
    // Seat 1 paints three cells of the last row, seat 2 one cell of the first row.
    for (const x of [2, 3, 4]) board[41 * 24 + x] = COLOURS.p1;
    board[0] = COLOURS.p2;
    for (const x of [5, 6]) board[20 * 24 + x] = COLOURS.p1;
    const view = {
      tick: 100,
      board,
      stamp,
    } as unknown as SplatView;
    const frame = frameFor({ width: 390, height: 380 });
    const room = frameFor({ width: 844, height: 258 }, true);
    expect(room.rows).toBe(42);
    expect(paintPaths(view, "p1", room, false).p2).toContain("M0 0h1");
    expect(paintPaths(view, "p2", room, false).p1).toContain("M19 0h3");
    const own = paintPaths(view, "p1", frame, true);
    expect(own.p1).toBe("M5 20h2v1h-2zM2 41h3v1h-3z");
    expect(own.p2).toBe("");
    // Seat 2 sees the same cells turned: its own end is the board's top row.
    const turned = paintPaths(view, "p2", frame, true);
    expect(turned.p2).toBe("M23 41h1v1h-1z");
    // The seat's own paint on the far side is out of sight, the rival's near the middle is not.
    expect(turned.p1).toBe("M17 21h2v1h-2z");
    stamp[41 * 24 + 3] = 90;
    const shiny = paintPaths({ ...view, stamp } as SplatView, "p1", frame, true);
    expect(shiny.p1Fresh).toBe("M3 41h1v1h-1z");
    expect(paintPaths({ ...view, stamp } as SplatView, "p1", frame, false).p1Fresh).toBe("");
  });

  it("counts seconds up and rounds shares", () => {
    expect(secondsOf(2700)).toBe(45);
    expect(secondsOf(1)).toBe(1);
    expect(secondsOf(0)).toBe(0);
    expect(percent(0.456)).toBe(46);
  });
});

describe("splat race view: vs Friend", () => {
  it("draws the board and both rollers in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("splat-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='splat-p2']"),
    ).not.toBeNull();
    expect(q("splat-roller-me-p1")).not.toBeNull();
    expect(q("splat-roller-rival-p2")).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("splat-digits-p1")?.textContent).toBe("45");
    expect(q("splat-label-p1")?.textContent).toBe("Press and drag to paint");
    // Each seat's own roller starts at its own end of the shared board.
    expect(roller("splat-roller-me-p1").y).toBeGreaterThan(30);
    expect(roller("splat-roller-me-p2").y).toBeLessThan(10);
    expect(roller("splat-roller-me-p1")).toEqual(roller("splat-roller-rival-p2"));
  });

  it("steers seat 1's roller up the board and paints behind it", async () => {
    await play("friend");
    const start = roller("splat-roller-me-p1");
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointermove", 1, 195, 120);
    await run(60);
    const moved = roller("splat-roller-me-p1");
    expect(moved.y).toBeLessThan(start.y - 3);
    expect(Math.abs(moved.x - start.x)).toBeLessThan(0.5);
    expect(Number(q("splat-p1")?.dataset.cellsMine)).toBeGreaterThan(20);
    expect(q("splat-paint-p1-p1")?.getAttribute("d")).not.toBe("");
    expect(q("splat-knob-p1")).not.toBeNull();
    expect(q("splat-label-p1")?.textContent).toBe("");
    // The same roller seen from the other seat has moved toward it, in that seat's frame.
    expect(roller("splat-roller-rival-p2").y).toBe(moved.y);
  });

  it("stops the roller when the finger lifts", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointermove", 1, 195, 120);
    await run(20);
    touch("p1", "pointerup", 1, 195, 120);
    await run(2);
    const stopped = roller("splat-roller-me-p1");
    await run(30);
    expect(roller("splat-roller-me-p1")).toEqual(stopped);
    expect(q("splat-knob-p1")).toBeNull();
  });

  it("steers seat 2 toward its rival in its own frame, while seat 1 drags at once", async () => {
    await play("friend");
    const a = roller("splat-roller-me-p1");
    const b = roller("splat-roller-me-p2");
    // The top seat's region is turned: dragging down the screen is "up" in its own frame.
    touch("p2", "pointerdown", 7, 195, 100);
    touch("p1", "pointerdown", 8, 195, 200);
    touch("p2", "pointermove", 7, 195, 180);
    touch("p1", "pointermove", 8, 195, 120);
    await run(40);
    expect(roller("splat-roller-me-p2").y).toBeGreaterThan(b.y + 2);
    expect(roller("splat-roller-me-p1").y).toBeLessThan(a.y - 2);
  });

  it("follows one finger per seat and ignores a second", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointerdown", 2, 100, 200);
    touch("p1", "pointermove", 2, 100, 120);
    await run(30);
    const idle = roller("splat-roller-me-p1");
    expect(idle.y).toBeCloseTo(40.4, 1);
    touch("p1", "pointermove", 1, 195, 120);
    await run(30);
    expect(roller("splat-roller-me-p1").y).toBeLessThan(idle.y - 2);
  });

  it("ends the round after 45 s with the shares showing", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointermove", 1, 195, 120);
    for (let i = 0; i < 60 && q("match")?.dataset.phase !== "round-end"; i += 1) await run(60);
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("splat-p1")?.dataset.done).toBe("true");
    expect(q("splat-bars-p1")).not.toBeNull();
    expect(q("splat-burst")).not.toBeNull();
    expect(q("splat-label-p1")?.textContent).toBe("Red painted more!");
    expect(q("splat-label-p2")?.textContent).toBe("Red painted more");
  });
});

describe("splat race view: vs Bot", () => {
  it("leaves the top seat to the bot, which paints through the core", async () => {
    await play("bot", 2);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("splat-label-p2")?.textContent).toBe("Bot paints here");
    expect(q("splat-knob-p2")).toBeNull();
    const start = roller("splat-roller-me-p2");
    await run(120);
    expect(roller("splat-roller-me-p2")).not.toEqual(start);
    expect(Number(q("splat-p2")?.dataset.cellsMine)).toBeGreaterThan(10);
    expect(Number(q("splat-p1")?.dataset.cellsRival)).toBeGreaterThan(10);
  });
});

describe("splat race view: reduced motion", () => {
  it("paints the same board without wet shine", async () => {
    await play("friend", null, { reduced: true });
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointermove", 1, 195, 120);
    await run(30);
    expect(q("splat-p1")?.dataset.reduced).toBe("true");
    expect(Number(q("splat-p1")?.dataset.cellsMine)).toBeGreaterThan(10);
    const fresh = app?.host.querySelector("[data-testid='splat-p1'] .splat-paint--fresh");
    expect(fresh?.getAttribute("d")).toBe("");
  });
});
