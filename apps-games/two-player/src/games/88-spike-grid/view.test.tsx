import type { Line, Tile, WaveView } from "@web-games/two-player-core/games/88-spike-grid";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  coveredCount,
  dangerTiles,
  dirOf,
  frameFor,
  hopperPlace,
  isStruck,
  placeOf,
  reachOf,
  stripPath,
  warningLevel,
} from "./floor";
import { game } from "./index";
import { makeSwipeSink } from "./swipe";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): Element[] => [...(app?.host.querySelectorAll(selector) ?? [])];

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

/** Swipes in the seat's own frame: the top seat's zone is turned, so its "up" is down the screen. */
const swipe = (seat: Seat, dir: "left" | "right" | "up" | "down", id = 1): void => {
  const dx = dir === "left" ? -60 : dir === "right" ? 60 : 0;
  const dy = dir === "up" ? -60 : dir === "down" ? 60 : 0;
  const sign = seat === "p1" ? 1 : -1;
  touch(seat, "pointerdown", id, 195, 190);
  touch(seat, "pointermove", id, 195 + sign * dx, 190 + sign * dy);
  touch(seat, "pointerup", id, 195 + sign * dx, 190 + sign * dy);
};

const tileOf = (id: string): Tile => ({
  col: Number(q(id)?.dataset.col),
  row: Number(q(id)?.dataset.row),
});

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(88, "RP", {
    slug: "spike-grid",
    name: "Spike Grid",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "spike-grid", mode, level, seed: 4 });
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

const wave = (patch: Partial<WaveView>): WaveView => ({
  id: 1,
  phase: "telegraph",
  left: 30,
  lines: [],
  danger: [],
  lethal: [],
  ...patch,
});

describe("spike grid view: floor maths", () => {
  it("fits the floor and its frame to the smaller side of the region", () => {
    const frame = frameFor(REGION);
    expect(frame.tile).toBeCloseTo(380 / 5.6, 5);
    expect(frame.viewBox).toBe("-0.8 -0.8 5.6 5.6");
  });

  it("stops a line's reach at the first stone from its origin", () => {
    const row: Line = { axis: "row", index: 1, from: "start" };
    expect(reachOf(row, [{ col: 2, row: 1 }])).toEqual([
      { col: 0, row: 1 },
      { col: 1, row: 1 },
    ]);
    expect(reachOf({ ...row, from: "end" }, [{ col: 2, row: 1 }])).toEqual([{ col: 3, row: 1 }]);
    expect(reachOf({ axis: "col", index: 0, from: "start" }, [])).toHaveLength(4);
    expect(reachOf(row, [{ col: 0, row: 1 }])).toEqual([]);
  });

  it("covers the line as the thrust runs, and all of it while held", () => {
    expect(coveredCount("telegraph", 30, 4)).toBe(0);
    expect(coveredCount("thrust", 9, 4)).toBe(0);
    expect(coveredCount("thrust", 5, 4)).toBe(2);
    expect(coveredCount("thrust", 1, 4)).toBe(4);
    expect(coveredCount("hold", 10, 3)).toBe(3);
    expect(coveredCount("thrust", 1, 2)).toBe(2);
  });

  it("places strips on the origin edge and builds their teeth", () => {
    expect(placeOf({ axis: "row", index: 2, from: "start" })).toEqual({ x: 0, y: 2.5, turn: 0 });
    expect(placeOf({ axis: "row", index: 2, from: "end" })).toEqual({ x: 4, y: 2.5, turn: 180 });
    expect(placeOf({ axis: "col", index: 1, from: "start" })).toEqual({ x: 1.5, y: 0, turn: 90 });
    expect(placeOf({ axis: "col", index: 1, from: "end" })).toEqual({ x: 1.5, y: 4, turn: -90 });
    expect(stripPath(2).match(/Z/g)?.length).toBe(2 * 8 + 1);
  });

  it("slides a hopper between tiles and spots one under a spike", () => {
    const still = { col: 1, row: 3, hop: null, queued: null };
    expect(hopperPlace(still)).toEqual({ x: 1.5, y: 3.5, progress: 0 });
    const mid = hopperPlace({ ...still, hop: { col: 1, row: 2, left: 11 / 2 } });
    expect(mid.y).toBeCloseTo(3, 5);
    expect(mid.progress).toBeCloseTo(0.5, 5);
    const lethal = [{ col: 1, row: 2 }];
    expect(isStruck(still, [wave({ lethal })])).toBe(false);
    expect(isStruck({ ...still, hop: { col: 1, row: 2, left: 3 } }, [wave({ lethal })])).toBe(true);
    expect(isStruck({ ...still, row: 2 }, [wave({ lethal })])).toBe(true);
  });

  it("tints only tiles in their warning and ramps the warning up", () => {
    const tile = { col: 0, row: 0 };
    expect(
      dangerTiles([
        wave({ danger: [tile, tile] }),
        wave({ phase: "hold", danger: [{ col: 3, row: 3 }] }),
      ]),
    ).toEqual([tile]);
    expect(warningLevel(60)).toBe(0);
    expect(warningLevel(0)).toBe(1);
  });

  it("reads the dominant axis of a swipe", () => {
    expect(dirOf(30, 5)).toBe("right");
    expect(dirOf(-30, 5)).toBe("left");
    expect(dirOf(5, -30)).toBe("up");
    expect(dirOf(5, 30)).toBe("down");
  });
});

describe("spike grid view: swipe sink", () => {
  it("fires on the way after 20 px, starts over from there and ignores a tap", () => {
    const seen: string[] = [];
    const sink = makeSwipeSink((dir) => seen.push(dir));
    sink.down(1, { x: 100, y: 100 }, 0);
    sink.up(1, { x: 100, y: 100 }, 50);
    expect(seen).toEqual([]);
    sink.down(2, { x: 100, y: 100 }, 0);
    sink.move(2, { x: 112, y: 100 }, 10);
    expect(seen).toEqual([]);
    sink.move(2, { x: 125, y: 100 }, 20);
    sink.move(2, { x: 125, y: 70 }, 30);
    sink.up(2, { x: 125, y: 70 }, 40);
    sink.move(2, { x: 300, y: 70 }, 50);
    expect(seen).toEqual(["right", "up"]);
  });
});

describe("spike grid view: vs Friend", () => {
  it("draws the floor upright in both seats with each hopper at its own end", async () => {
    await play("friend");
    expect(q("spike-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='spike-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(all("[data-testid='spike-p1'] [data-testid='spike-stone']")).toHaveLength(3);
    expect(tileOf("spike-hopper-own-p1")).toEqual({ col: 1, row: 3 });
    expect(tileOf("spike-hopper-own-p2")).toEqual({ col: 1, row: 3 });
    expect(tileOf("spike-hopper-rival-p1")).toEqual({ col: 2, row: 0 });
    expect(q("spike-label-p1")?.textContent).toBe("Swipe to hop");
    expect(q("spike-waves-p1")?.textContent).toBe("Waves 0");
  });

  it("hops seat 1 on a swipe and shows the move in the other seat's frame", async () => {
    await play("friend");
    const start = tileOf("spike-hopper-own-p1");
    const dirs = ["up", "left", "right"] as const;
    let moved = false;
    for (const dir of dirs) {
      swipe("p1", dir);
      await run(2);
      if (q("spike-hopper-own-p1")?.dataset.hopping === "true") {
        moved = true;
        break;
      }
    }
    expect(moved).toBe(true);
    await run(20);
    const landed = tileOf("spike-hopper-own-p1");
    expect(landed).not.toEqual(start);
    // The core turns the floor half a turn for the top seat, so the rival sits on the mirrored tile.
    expect(tileOf("spike-hopper-rival-p2")).toEqual({ col: 3 - landed.col, row: 3 - landed.row });
  });

  it("hops seat 2 in its own frame while seat 1 hops at the same time", async () => {
    await play("friend");
    const a = tileOf("spike-hopper-own-p1");
    const b = tileOf("spike-hopper-own-p2");
    for (const dir of ["up", "left", "right"] as const) {
      swipe("p1", dir, 1);
      swipe("p2", dir, 2);
      await run(1);
    }
    await run(30);
    expect(tileOf("spike-hopper-own-p1")).not.toEqual(a);
    expect(tileOf("spike-hopper-own-p2")).not.toEqual(b);
  });

  it("ignores a tap", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 190);
    touch("p1", "pointerup", 1, 195, 190);
    await run(5);
    expect(q("spike-hopper-own-p1")?.dataset.hopping).toBe("false");
    expect(tileOf("spike-hopper-own-p1")).toEqual({ col: 1, row: 3 });
  });

  it("warns first, then thrusts spikes, and ends the round on a hit", async () => {
    await play("friend");
    let warned = false;
    let struck = false;
    for (let i = 0; i < 120 && q("match")?.dataset.phase === "playing"; i += 1) {
      await run(10);
      if (q("spike-p1")?.dataset.warning === "true") {
        warned = true;
        expect(all("[data-testid='spike-p1'] [data-testid='spike-danger']").length).toBeGreaterThan(
          0,
        );
        expect(
          all("[data-testid='spike-p1'] [data-testid='spike-warning']").length,
        ).toBeGreaterThan(0);
        expect(all("[data-testid='spike-p1'] [data-testid='spike-strip']")).toHaveLength(0);
      }
      if (all("[data-testid='spike-p1'] [data-testid='spike-strip']").length > 0) struck = true;
    }
    expect(warned).toBe(true);
    expect(struck).toBe(true);
    expect(Number(q("spike-p1")?.dataset.survived)).toBeGreaterThanOrEqual(0);
  });
});

describe("spike grid view: vs Bot", () => {
  it("leaves the top seat to the bot, which hops through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("spike-label-p2")?.textContent).toBe("Bot dodges here");
    expect(q("spike-chip-own-p2")?.textContent).toContain("Bot");
    expect(q("spike-chip-rival-p1")?.textContent).toContain("Bot");
    const start = tileOf("spike-hopper-own-p2");
    let moved = false;
    for (let i = 0; i < 120 && !moved; i += 1) {
      await run(10);
      const here = tileOf("spike-hopper-own-p2");
      moved = here.col !== start.col || here.row !== start.row;
      if (q("match")?.dataset.phase !== "playing") break;
    }
    touch("p2", "pointerdown", 9, 195, 190);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(moved).toBe(true);
  });

  it("still lets the human seat hop", async () => {
    await play("bot", 1);
    for (const dir of ["up", "left", "right"] as const) swipe("p1", dir);
    await run(20);
    expect(tileOf("spike-hopper-own-p1")).not.toEqual({ col: 1, row: 3 });
  });
});

describe("spike grid view: reduced motion", () => {
  it("draws the same floor without the pulsing tint", async () => {
    await play("friend", null, true);
    expect(q("spike-p1")?.dataset.reduced).toBe("true");
    for (let i = 0; i < 12 && q("spike-p1")?.dataset.warning !== "true"; i += 1) await run(10);
    expect(q("spike-p1")?.dataset.warning).toBe("true");
    expect(all(".spike-danger--pulse")).toHaveLength(0);
    expect(all("[data-testid='spike-danger']").length).toBeGreaterThan(0);
  });
});
