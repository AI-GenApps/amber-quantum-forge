import { describe, expect, it } from "vitest";
import { evaluate } from "../src/ai/eval";
import { START_FEN } from "../src/fen";
import { mustParse } from "./helpers/positions";

const score = (fen: string, extras = false): number => evaluate(mustParse(fen), extras);

describe("evaluation", () => {
  it("is symmetric at the start position", () => {
    expect(score(START_FEN)).toBe(0);
    expect(score(START_FEN, true)).toBe(0);
  });

  it("is from the side to move's view", () => {
    const white = score("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1");
    const black = score("4k3/8/8/8/8/8/4P3/4K3 b - - 0 1");
    expect(white).toBeGreaterThan(0);
    expect(black).toBe(-white);
  });

  it("counts material with the standard values", () => {
    const base = "4k3/8/8/8/8/8/8/4K3 w - - 0 1";
    expect(score(base)).toBe(0);
    const queen = score("4k3/8/8/8/8/8/8/3QK3 w - - 0 1");
    const rook = score("4k3/8/8/8/8/8/8/3RK3 w - - 0 1");
    const bishop = score("4k3/8/8/8/8/8/8/3BK3 w - - 0 1");
    const knight = score("4k3/8/8/8/8/8/8/3NK3 w - - 0 1");
    expect(queen).toBeGreaterThan(rook);
    expect(rook).toBeGreaterThan(bishop);
    expect(bishop).toBeGreaterThanOrEqual(knight);
    expect(queen).toBeGreaterThan(850);
    expect(queen).toBeLessThan(1000);
  });

  it("prefers central knights and advanced pawns by piece-square tables", () => {
    const center = score("4k3/8/8/8/3N4/8/8/4K3 w - - 0 1");
    const rim = score("4k3/8/8/8/8/8/8/N3K3 w - - 0 1");
    expect(center).toBeGreaterThan(rim);
    const advanced = score("4k3/8/8/4P3/8/8/8/4K3 w - - 0 1");
    const home = score("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1");
    expect(advanced).toBeGreaterThan(home);
  });

  it("pulls the king toward the centre in the endgame", () => {
    const centre = score("4k3/8/8/8/4K3/8/8/8 w - - 0 1");
    const corner = score("4k3/8/8/8/8/8/8/K7 w - - 0 1");
    expect(centre).toBeGreaterThan(corner);
  });

  it("gives the master extras: bishop pair, passed pawns, mobility", () => {
    const pair = "4k3/8/8/8/8/8/8/2B1KB2 w - - 0 1";
    expect(score(pair, true)).toBeGreaterThan(score(pair, false));
    const passed = "4k3/8/8/4P3/8/8/8/4K3 w - - 0 1";
    expect(score(passed, true)).toBeGreaterThan(score(passed, false));
    const open = "4k3/8/8/8/3Q4/8/8/4K3 w - - 0 1";
    const cramped = "4k3/8/8/8/8/8/8/Q3K3 w - - 0 1";
    expect(score(open, true) - score(open, false)).toBeGreaterThan(
      score(cramped, true) - score(cramped, false),
    );
  });

  it("rewards a pawn shield in the middlegame", () => {
    const shielded = "r3k2r/pppqpppp/8/8/8/8/PPPQPPPP/R4RK1 w kq - 0 1";
    const bare = "r3k2r/pppqpppp/8/8/8/8/P2QP2P/R4RK1 w kq - 0 1";
    expect(score(shielded, true)).toBeGreaterThan(score(bare, true));
  });
});
