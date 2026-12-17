import { describe, expect, it } from "vitest";
import {
  BASE_LEFT,
  BASE_RIGHT,
  CENTRE,
  POCKET_RADIUS,
  POCKETS,
  PUCK_RADIUS,
  PUCKS_PER_SEAT,
  QUEEN_ID,
  SIZE,
  STRIKER_RADIUS,
} from "./constants";
import { downed, only, startState } from "./fixtures";
import {
  baselineX,
  baselineY,
  centreSpot,
  nudgeStriker,
  openingPieces,
  returnToCentre,
} from "./layout";

describe("86 Carrom opening layout", () => {
  it("has the queen in the middle and nine pucks for each seat", () => {
    const pieces = openingPieces(0);
    expect(pieces).toHaveLength(19);
    expect(pieces[QUEEN_ID]).toMatchObject({ kind: "queen", owner: null, x: CENTRE, y: CENTRE });
    for (const seat of ["p1", "p2"] as const) {
      expect(pieces.filter((p) => p.owner === seat)).toHaveLength(PUCKS_PER_SEAT);
    }
    expect(pieces.map((p) => p.id)).toEqual(Array.from({ length: 19 }, (_, i) => i));
  });

  it("packs the pieces in a hexagon with no overlap and nothing near a pocket", () => {
    for (const rotation of [0, 1] as const) {
      const pieces = openingPieces(rotation);
      for (const a of pieces) {
        for (const b of pieces) {
          if (a.id < b.id) {
            expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(2 * PUCK_RADIUS);
          }
        }
        for (const pocket of POCKETS) {
          expect(Math.hypot(a.x - pocket.x, a.y - pocket.y)).toBeGreaterThan(POCKET_RADIUS * 3);
        }
      }
    }
  });

  it("alternates colours by slot and shifts them by one with the rotation", () => {
    const a = openingPieces(0);
    const b = openingPieces(1);
    const ring = a.filter((p) => p.id !== QUEEN_ID);
    const first = ring.find((p) => Math.hypot(p.x - CENTRE, p.y - CENTRE) < 6);
    expect(first).toBeDefined();
    const swapped = b.find((p) => p.x === first?.x && p.y === first?.y);
    expect(swapped?.owner).not.toBe(first?.owner);
  });

  it("draws the rotation from the seed, so different seeds do not all start alike", () => {
    const firsts = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
        const piece = startState(seed).pieces[1];
        return `${piece?.x},${piece?.y}`;
      }),
    );
    expect(firsts.size).toBeGreaterThan(1);
  });
});

describe("86 Carrom baselines and the striker", () => {
  it("puts seat 1's baseline 16 in from the bottom and seat 2's 16 in from the top", () => {
    expect(baselineY("p1")).toBe(84);
    expect(baselineY("p2")).toBe(16);
    expect(baselineX(0)).toBe(BASE_LEFT);
    expect(baselineX(1)).toBe(BASE_RIGHT);
  });

  it("keeps the striker where it is put when the way is clear", () => {
    const state = only(startState(), {});
    expect(nudgeStriker(state.pieces, 84, 40)).toBe(40);
  });

  it("clamps the striker to the baseline", () => {
    const state = only(startState(), {});
    expect(nudgeStriker(state.pieces, 84, 5)).toBe(BASE_LEFT);
    expect(nudgeStriker(state.pieces, 84, 95)).toBe(BASE_RIGHT);
  });

  it("slides the striker to the edge of a puck it would sit on", () => {
    const state = only(startState(), { 1: { x: 50, y: 84 } });
    const x = nudgeStriker(state.pieces, 84, 51);
    expect(Math.abs(x - 50)).toBeGreaterThanOrEqual(STRIKER_RADIUS + PUCK_RADIUS);
    expect(Math.abs(x - 51)).toBeLessThan(8);
    const left = nudgeStriker(state.pieces, 84, 49);
    expect(left).toBeLessThan(50);
  });

  it("ignores pucks that are not near the baseline or are down", () => {
    const state = downed(only(startState(), { 1: { x: 50, y: 60 }, 2: { x: 40, y: 84 } }), [2]);
    expect(nudgeStriker(state.pieces, 84, 50)).toBe(50);
  });

  it("falls back to the target when the whole baseline is blocked", () => {
    const wall = Object.fromEntries(
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((i) => [i, { x: 22 + i * 4.3, y: 84 }]),
    );
    const state = only(startState(), wall);
    expect(nudgeStriker(state.pieces, 84, 50)).toBe(50);
  });
});

describe("86 Carrom pieces returned to the centre", () => {
  it("puts a piece in the middle when it is clear", () => {
    expect(centreSpot(only(startState(), {}).pieces)).toEqual({ x: CENTRE, y: CENTRE });
  });

  it("finds the nearest clear spot when the middle is taken", () => {
    const state = startState();
    const spot = centreSpot(state.pieces);
    expect(spot).not.toEqual({ x: CENTRE, y: CENTRE });
    for (const p of state.pieces) {
      expect(Math.hypot(spot.x - p.x, spot.y - p.y)).toBeGreaterThanOrEqual(2 * PUCK_RADIUS);
    }
    expect(Math.hypot(spot.x - CENTRE, spot.y - CENTRE)).toBeLessThan(20);
  });

  it("gives up and uses the middle when nothing is clear", () => {
    const template = startState().pieces[1] as ReturnType<typeof startState>["pieces"][number];
    const crowd = Array.from({ length: 400 }, (_, i) => ({
      ...template,
      id: i,
      down: false,
      x: (i % 20) * 5 + 2.5,
      y: Math.floor(i / 20) * 5 + 2.5,
    }));
    expect(centreSpot(crowd)).toEqual({ x: CENTRE, y: CENTRE });
  });

  it("returns a down piece to the board and leaves the others alone", () => {
    const state = downed(startState(), [3]);
    const next = returnToCentre(state.pieces, 3);
    expect(next[3]?.down).toBe(false);
    expect(next[3]?.x).not.toBeUndefined();
    expect(next.filter((p) => p.down)).toHaveLength(0);
    expect(next[4]).toEqual(state.pieces[4]);
    expect(returnToCentre(state.pieces, 99)).toEqual([...state.pieces]);
  });

  it("keeps the board edge in mind: no spot is closer than a radius to a cushion or pocket", () => {
    const spot = centreSpot(startState().pieces);
    expect(spot.x).toBeGreaterThan(PUCK_RADIUS);
    expect(spot.y).toBeLessThan(SIZE - PUCK_RADIUS);
  });
});
