import { describe, expect, it } from "vitest";
import { DECELERATION, QUEEN_ID, REST_SPEED, STRIKER_ID } from "./constants";
import { makeRng, only, startState } from "./fixtures";
import { createTable, isMoving, radiusOf, readTable, rollOut, rollStep, stepTable } from "./table";
import type { Piece, Striker } from "./types";

const board = (spots: Record<number, Partial<Piece> & { x: number; y: number }>): Piece[] =>
  only(startState(), spots).pieces.map((p) => {
    const spot = spots[p.id];
    return spot ? { ...p, ...spot, down: false } : p;
  });

const striker = (x: number, y: number, vx = 0, vy = 0): Striker => ({ x, y, vx, vy });

describe("86 Carrom table physics", () => {
  it("slows a piece by 24 units/s per second", () => {
    const pieces = board({ 1: { x: 30, y: 50, vx: 60, vy: 0 } });
    const next = rollStep(pieces, null, makeRng(1)).pieces[1] as Piece;
    expect(next.vx).toBeCloseTo(60 - DECELERATION / 60, 1);
    expect(next.x).toBeGreaterThan(30);
  });

  it("stops a piece that falls under the rest speed", () => {
    const pieces = board({ 1: { x: 30, y: 50, vx: REST_SPEED - 0.5, vy: 0 } });
    const rolled = rollStep(pieces, null, makeRng(1));
    expect((rolled.pieces[1] as Piece).vx).toBe(0);
    expect(rolled.moving).toBe(false);
  });

  it("rolls a piece to rest about v squared over 2a away", () => {
    const pieces = board({ 1: { x: 30, y: 50, vx: 30, vy: 0 } });
    const rolled = rollOut(pieces, null, makeRng(1), 2000);
    const stop = (rolled.pieces[1] as Piece).x;
    expect(stop).toBeGreaterThan(30 + 30 ** 2 / (2 * DECELERATION) - 3);
    expect(stop).toBeLessThan(30 + 30 ** 2 / (2 * DECELERATION) + 0.1);
    expect(rolled.pieces.every((p) => p.vx === 0 && p.vy === 0)).toBe(true);
    expect(rolled.striker).toBeNull();
  });

  it("bounces off a cushion at 0.7", () => {
    let pieces = board({ 1: { x: 90, y: 50, vx: 60, vy: 0 } });
    let bounced = 0;
    let incoming = 0;
    for (let i = 0; i < 120 && bounced === 0; i += 1) {
      const before = (pieces[1] as Piece).vx;
      pieces = rollStep(pieces, null, makeRng(1)).pieces;
      const after = (pieces[1] as Piece).vx;
      if (after < 0) {
        bounced = after;
        incoming = before;
      }
    }
    expect(bounced).toBeLessThan(0);
    expect(-bounced / incoming).toBeGreaterThan(0.6);
    expect(-bounced / incoming).toBeLessThan(0.78);
  });

  it("bounces a puck off a resting puck at 0.9", () => {
    const pieces = board({
      1: { x: 40, y: 50, vx: 100, vy: 0 },
      2: { x: 46, y: 50, vx: 0, vy: 0 },
    });
    let rolled = rollStep(pieces, null, makeRng(1));
    for (let i = 0; i < 6 && (rolled.pieces[2] as Piece).vx === 0; i += 1) {
      rolled = rollStep(rolled.pieces, null, makeRng(1));
    }
    expect((rolled.pieces[2] as Piece).vx).toBeGreaterThan(90);
    expect(Math.abs((rolled.pieces[1] as Piece).vx)).toBeLessThan(10);
  });

  it("makes the striker three times as heavy as a puck", () => {
    const pieces = board({ 1: { x: 46, y: 50, vx: 0, vy: 0 } });
    let rolled = rollStep(pieces, striker(40, 50, 100, 0), makeRng(1));
    for (let i = 0; i < 6 && (rolled.pieces[1] as Piece).vx === 0; i += 1) {
      rolled = rollStep(rolled.pieces, rolled.striker, makeRng(1));
    }
    expect((rolled.pieces[1] as Piece).vx).toBeGreaterThan(130);
    expect(rolled.striker?.vx).toBeGreaterThan(40);
  });

  it("takes a piece that reaches a pocket off the board", () => {
    const pieces = board({ 1: { x: 10, y: 10, vx: -40, vy: -40 } });
    let rolled = rollStep(pieces, null, makeRng(1));
    for (let i = 0; i < 30 && rolled.potted.length === 0; i += 1) {
      rolled = rollStep(rolled.pieces, null, makeRng(1));
    }
    expect(rolled.potted).toEqual([1]);
    expect((rolled.pieces[1] as Piece).down).toBe(true);
    expect(rolled.moving).toBe(false);
  });

  it("does not take a piece that stops short of the pocket", () => {
    const pieces = board({ 1: { x: 3, y: 20, vx: 0, vy: -20 } });
    const rolled = rollOut(pieces, null, makeRng(1), 300);
    expect(rolled.potted).toEqual([]);
    expect((rolled.pieces[1] as Piece).down).toBe(false);
  });

  it("flags a striker that reaches a pocket", () => {
    const pieces = board({});
    let rolled = rollStep(pieces, striker(10, 10, -50, -50), makeRng(1));
    for (let i = 0; i < 30 && !rolled.strikerDown; i += 1) {
      rolled = rollStep(rolled.pieces, rolled.striker, makeRng(1));
    }
    expect(rolled.strikerDown).toBe(true);
    expect(rolled.striker).toBeNull();
  });

  it("leaves down pieces out of the world", () => {
    const table = createTable(
      startState().pieces.map((p) => ({ ...p, down: p.id > 2 })),
      null,
      makeRng(1),
    );
    expect(table.entries.map((e) => e.id)).toEqual([0, 1, 2]);
    expect(isMoving(table)).toBe(false);
    stepTable(table);
    const read = readTable(table, startState().pieces, null);
    expect(read.pieces).toHaveLength(19);
  });

  it("knows the size of each piece", () => {
    expect(radiusOf({ kind: "queen" })).toBe(2.8);
    expect(radiusOf({ kind: "puck" })).toBe(2.8);
    expect(STRIKER_ID).toBeGreaterThan(QUEEN_ID);
  });

  it("gives the same motion stepping one step at a time as playing it out", () => {
    const pieces = board({
      1: { x: 50, y: 60, vx: 20, vy: -45 },
      2: { x: 56, y: 40, vx: 0, vy: 0 },
    });
    let stepped = { pieces, striker: striker(50, 84, 10, -120) as Striker | null };
    for (let i = 0; i < 40; i += 1) {
      const rolled = rollStep(stepped.pieces, stepped.striker, makeRng(1));
      stepped = { pieces: rolled.pieces, striker: rolled.striker };
    }
    const table = createTable(pieces, striker(50, 84, 10, -120), makeRng(1));
    for (let i = 0; i < 40; i += 1) stepTable(table);
    const together = readTable(table, pieces, striker(50, 84, 10, -120));
    expect((together.pieces[1] as Piece).x).toBeCloseTo((stepped.pieces[1] as Piece).x, 6);
    expect(together.striker?.y).toBeCloseTo(stepped.striker?.y ?? 0, 6);
  });
});
