import { describe, expect, it } from "vitest";
import { BOOK_FIXTURE_LINES, buildBook, lookupBook, plyOf, selectBookMove } from "../src/ai/book";
import { hintMove } from "../src/ai/hint";
import { chooseMove, getPersona } from "../src/ai/personas";
import { createPosition, toFen } from "../src/fen";
import { createGame } from "../src/game";
import { mulberry32 } from "../src/rng";
import { MATE_IN_ONE, moveName, mustParse } from "./helpers/positions";

describe("opening book", () => {
  const built = buildBook(BOOK_FIXTURE_LINES);

  it("loads the three-line fixture", () => {
    expect(built.ok).toBe(true);
    if (built.ok) expect(built.book.lineCount).toBe(3);
  });

  it("reports an illegal line with its position", () => {
    const bad = buildBook(["1.e4 e5 2.Ke3"]);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toEqual({ line: 0, ply: 2, san: "Ke3" });
  });

  it("offers the first moves of every line", () => {
    if (!built.ok) throw new Error("book failed");
    const names = lookupBook(built.book, createPosition(), 4).map(moveName).sort();
    expect(names).toEqual(["d2d4", "e2e4"]);
  });

  it("follows a line through transpositions of the move order", () => {
    if (!built.ok) throw new Error("book failed");
    const game = createGame();
    for (const san of ["e4", "e5", "Nf3"]) game.play(san);
    expect(lookupBook(built.book, game.position(), 10).map(moveName)).toEqual(["b8c6"]);
  });

  it("respects the persona's book plies", () => {
    if (!built.ok) throw new Error("book failed");
    const game = createGame();
    for (const san of ["e4", "e5", "Nf3", "Nc6"]) game.play(san);
    const position = game.position();
    expect(plyOf(position)).toBe(4);
    expect(lookupBook(built.book, position, 4)).toHaveLength(0);
    expect(lookupBook(built.book, position, 5)).toHaveLength(1);
  });

  it("is used by chooseMove inside the limit and ignored outside it", () => {
    if (!built.ok) throw new Error("book failed");
    const pip = getPersona("pip");
    const first = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const move = chooseMove(createPosition(), pip, seed, built.book);
      if (move) first.add(moveName(move));
    }
    expect([...first].sort()).toEqual(["d2d4", "e2e4"]);
    const late = createGame();
    for (const san of ["e4", "e5", "Nf3", "Nc6", "Bc4"]) late.play(san);
    const rng = mulberry32(1);
    expect(selectBookMove(built.book, late.position(), pip.bookPlies, rng)).toBeNull();
  });

  it("is not consulted when the position is out of book", () => {
    if (!built.ok) throw new Error("book failed");
    const position = mustParse("4k3/8/8/8/8/8/8/R3K3 w - - 0 1");
    expect(lookupBook(built.book, position, 100)).toHaveLength(0);
  });
});

describe("hints", () => {
  it("returns the best move with a short reason", () => {
    const hint = hintMove(mustParse(MATE_IN_ONE[0] ?? ""));
    expect(hint?.san).toBe("Ra8#");
    expect(hint?.reason).toBe("Checkmates the king.");
  });

  it("explains captures, castling and development", () => {
    const capture = hintMove(mustParse("4k3/8/8/8/8/8/3q4/3QK3 w - - 0 1"));
    expect(capture?.reason).toMatch(/Captures the queen/);
    const start = hintMove(createPosition());
    expect(start?.reason.length).toBeGreaterThan(5);
    expect(start?.reason.length).toBeLessThan(80);
  });

  it("returns null when the game is over", () => {
    expect(hintMove(mustParse("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"))).toBeNull();
  });

  it("is deterministic and does not move the board", () => {
    const position = mustParse(
      "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    );
    const before = toFen(position);
    const a = hintMove(position);
    const b = hintMove(position);
    expect(a?.san).toBe(b?.san);
    expect(toFen(position)).toBe(before);
  });
});
