import { describe, expect, it } from "vitest";
import { collide, type Shape } from "./collide";
import { PLATFORM_TOP } from "./constants";
import { outlineOf, towerTop } from "./geometry";
import { HULL_IDS, HULLS, isHullId } from "./hulls";
import { hullAt } from "./sequence";
import { type Impulses, platformOutline, stepPieces } from "./solver";
import { cubTower, piece } from "./test-helpers";
import type { Piece } from "./types";

const polygon = (
  hull: "bun" | "cub" | "wedge" | "shell",
  x: number,
  y: number,
  angle = 0,
): Shape => ({
  x,
  y,
  radius: 0,
  verts: outlineOf(hull, x, y, angle),
});

const circle = (x: number, y: number, radius = 5): Shape => ({ x, y, radius, verts: [] });

const settle = (pieces: Piece[], steps = 400): Piece[] => {
  let current = pieces;
  let impulses: Impulses = {};
  for (let i = 0; i < steps; i += 1) {
    const stepped = stepPieces(current, impulses);
    current = stepped.pieces;
    impulses = stepped.impulses;
  }
  return current;
};

describe("stack hulls", () => {
  it("has the six hulls with the sizes from the rules", () => {
    expect(HULL_IDS).toHaveLength(6);
    expect(HULLS.puff.radius).toBe(5);
    expect(HULLS.bun.area).toBeCloseTo(16 * 8);
    expect(HULLS.snail.area).toBeCloseTo(8 * 16);
    expect(HULLS.cub.area).toBeCloseTo(11 * 11);
    expect(HULLS.wedge.area).toBeCloseTo((14 * 11) / 2);
    expect(HULLS.shell.area).toBeCloseTo((3 * Math.sqrt(3) * 49) / 2);
    const ys = HULLS.wedge.verts.map((v) => v.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(11);
  });

  it("centres every outline on its centre of mass and gives it inertia", () => {
    for (const id of HULL_IDS) {
      const hull = HULLS[id];
      expect(hull.inertia).toBeGreaterThan(0);
      expect(hull.reach).toBeGreaterThan(0);
      if (hull.verts.length === 0) continue;
      const cx = hull.verts.reduce((s, v) => s + v.x, 0) / hull.verts.length;
      expect(Math.abs(cx)).toBeLessThan(1e-9);
    }
    expect(isHullId("shell")).toBe(true);
    expect(isHullId("dragon")).toBe(false);
    expect(isHullId(3)).toBe(false);
  });

  it("deals the same hull for the same sequence and index, and varies across indexes", () => {
    expect(hullAt(7, 3)).toBe(hullAt(7, 3));
    const seen = new Set(Array.from({ length: 60 }, (_, i) => hullAt(7, i)));
    expect(seen.size).toBe(6);
    const other = Array.from({ length: 20 }, (_, i) => hullAt(8, i)).join();
    expect(other).not.toBe(Array.from({ length: 20 }, (_, i) => hullAt(7, i)).join());
  });

  it("measures the top of a tower, and the platform when it is empty", () => {
    expect(towerTop([])).toBe(PLATFORM_TOP);
    expect(towerTop([piece(0, "cub", 60, 94.5)])).toBeCloseTo(89);
    expect(platformOutline()).toHaveLength(4);
  });
});

describe("stack contacts", () => {
  it("finds two contacts for a box resting on a box", () => {
    const contacts = collide(polygon("cub", 60, 94.5), polygon("cub", 60, 83.5));
    expect(contacts).toHaveLength(2);
    for (const c of contacts) {
      expect(c.ny).toBeCloseTo(-1);
      expect(c.sep).toBeLessThanOrEqual(0.1);
    }
  });

  it("flips the reference face when the second shape owns the best axis", () => {
    const contacts = collide(polygon("cub", 60, 83.5), polygon("cub", 60, 94.5));
    expect(contacts.length).toBeGreaterThan(0);
    for (const c of contacts) expect(c.ny).toBeCloseTo(1);
  });

  it("finds nothing for shapes that are apart", () => {
    expect(collide(polygon("cub", 20, 94.5), polygon("cub", 60, 94.5))).toEqual([]);
    expect(collide(circle(20, 20), circle(60, 20))).toEqual([]);
    expect(collide(circle(20, 20), polygon("cub", 60, 94.5))).toEqual([]);
    expect(collide(polygon("cub", 60, 94.5), circle(20, 20))).toEqual([]);
    expect(collide(polygon("cub", 60, 94.5), polygon("cub", 60, 70))).toEqual([]);
    expect(collide(polygon("cub", 60, 94.5), polygon("cub", 90, 94.5))).toEqual([]);
  });

  it("collides two circles along the line between their centres", () => {
    const [c] = collide(circle(0, 0), circle(8, 0));
    expect(c?.nx).toBeCloseTo(1);
    expect(c?.sep).toBeCloseTo(-2);
    const [same] = collide(circle(5, 5), circle(5, 5));
    expect(same?.ny).toBe(1);
  });

  it("collides a circle on the face, the corners and inside a box", () => {
    const box = polygon("cub", 60, 94.5);
    const [top] = collide(circle(60, 84), box);
    expect(top?.ny).toBeCloseTo(1);
    expect(top?.sep).toBeCloseTo(0);
    const [right] = collide(box, circle(60 + 5.5 + 4.9, 94.5 - 5.5 - 0.5));
    expect(right).toBeDefined();
    const [left] = collide(circle(60 - 5.5 - 3, 94.5 - 5.5 - 3), box);
    expect(left).toBeDefined();
    expect(left?.sep).toBeLessThan(0.1);
    expect(collide(circle(60 - 5.5 - 4, 94.5 - 5.5 - 4), box)).toEqual([]);
    expect(collide(circle(60 + 5.5 + 4, 94.5 - 5.5 - 4), box)).toEqual([]);
    const [inside] = collide(circle(60, 94.5), box);
    expect(inside?.sep).toBeLessThan(-5);
    const [corner] = collide(circle(60, 94.5 - 5.5), polygon("wedge", 60, 100));
    expect(corner).toBeDefined();
  });

  it("handles a circle exactly on a corner", () => {
    const box = polygon("cub", 60, 94.5);
    const [onCorner] = collide(circle(60 + 5.5 + 2, 94.5 - 5.5 - 2), box);
    expect(onCorner?.nx).toBeLessThan(0);
    expect(onCorner?.ny).toBeGreaterThan(0);
    const [atCorner] = collide(circle(60 + 5.5, 94.5 - 5.5, 0.5), box);
    expect(atCorner).toBeDefined();
  });
});

describe("stack solver", () => {
  it("lets a box fall and rest on the platform", () => {
    const [cub] = settle([piece(0, "cub", 60, 80)]);
    expect(cub?.y).toBeCloseTo(94.5, 0);
    expect(Math.hypot(cub?.vx ?? 9, cub?.vy ?? 9)).toBeLessThan(0.5);
  });

  it("rests a wedge and a hexagon flat and a puff on its single point", () => {
    const [wedge] = settle([piece(0, "wedge", 60, 80)]);
    expect(wedge?.y).toBeCloseTo(PLATFORM_TOP - 11 / 3, 0);
    const [shell] = settle([piece(0, "shell", 60, 80)]);
    expect(Math.abs(Math.sin(((shell?.angle ?? 0) * 3) / 1))).toBeLessThan(0.2);
    const [puff] = settle([piece(0, "puff", 60, 80)]);
    expect(puff?.y).toBeCloseTo(95, 0);
  });

  it("turns a box standing on a corner onto a face", () => {
    const [diamond] = settle([piece(0, "bun", 60, 80, Math.PI / 4)], 600);
    expect(Math.abs((diamond?.angle ?? 1) % (Math.PI / 2))).toBeLessThan(0.05);
  });

  it("carries a stack of boxes without it sagging or sliding", () => {
    const settled = settle(cubTower(8), 300);
    expect(settled[7]?.y).toBeCloseTo(94.5 - 7 * 11, 0);
    expect(Math.abs((settled[7]?.x ?? 0) - 60)).toBeLessThan(0.5);
  });

  it("drops a piece that overhangs the platform edge", () => {
    const settled = settle([piece(0, "cub", 90, 94.5)], 200);
    expect(settled[0]?.y).toBeGreaterThan(112);
  });

  it("rolls a puff off a wedge peak and bounces pieces off each other", () => {
    const rolled = settle([piece(0, "wedge", 60, 96.3), piece(1, "puff", 60.5, 78)], 400);
    expect(rolled[1]?.x).not.toBeCloseTo(60.5, 0);
    const bounced = settle([piece(0, "puff", 60, 70), piece(1, "puff", 61, 50)], 400);
    expect(bounced.every((p) => p.y < 112)).toBe(true);
  });

  it("clamps absurd speeds and does nothing for an empty tower", () => {
    expect(stepPieces([])).toEqual({ pieces: [], impulses: {} });
    const [fast] = stepPieces([{ ...piece(0, "cub", 60, -500), vy: 5000 }]).pieces;
    expect(Math.hypot(fast?.vx ?? 0, fast?.vy ?? 0)).toBeLessThan(205);
  });

  it("gives the same result twice for the same pieces", () => {
    const start = [piece(0, "shell", 58, 60, 0.7), piece(1, "bun", 62, 30, 0.3)];
    expect(JSON.stringify(settle(start, 200))).toBe(JSON.stringify(settle(start, 200)));
  });
});
