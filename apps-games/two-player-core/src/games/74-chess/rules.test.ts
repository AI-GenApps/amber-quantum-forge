import { START_FEN, squareName } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import {
  fenOf,
  fresh,
  fromFen,
  makeRng,
  playSan,
  randomPosition,
  sanAction,
  step,
} from "./helpers.testkit";
import { core, metadata } from "./index";
import { moveKey } from "./rules";

const rng = () => ({ rng: makeRng(0) });
const sq = (name: string): number =>
  "abcdefgh".indexOf(name[0] as string) + 8 * (Number(name[1]) - 1);
const move = (from: string, to: string, promotion = 0) => ({
  from: sq(from),
  to: sq(to),
  promotion,
});

describe("74 chess: setup", () => {
  it("has the catalog metadata and one round per match", () => {
    expect(metadata).toEqual({
      id: 74,
      slug: "chess",
      name: "Chess",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("74-chess");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("starts from the standard position with 20 legal moves for White, who is the first seat", () => {
    const state = fresh();
    expect(fenOf(state)).toBe(START_FEN);
    expect(state.white).toBe("p1");
    expect(state.turn).toBe("p1");
    expect(core.legalActions?.(state, "p1")).toHaveLength(20);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
    expect(core.actor(state)).toBe("p1");
    expect(core.outcome(state)).toBeNull();
  });

  it("lets seat 2 play White when it starts, and swaps turns after a move", () => {
    const state = fresh("p2");
    expect(state.white).toBe("p2");
    expect(state.turn).toBe("p2");
    const next = playSan("e4", state);
    expect(next.turn).toBe("p1");
    expect(core.actor(next)).toBe("p1");
  });
});

describe("74 chess: moves", () => {
  it("plays a move without changing the state it was given", () => {
    const state = fresh();
    const before = fenOf(state);
    const next = step(state, sanAction(state, "e4"));
    expect(fenOf(state)).toBe(before);
    expect(state.keys).toHaveLength(1);
    expect(fenOf(next)).toContain("4P3");
    expect(next.keys).toHaveLength(2);
    expect(next.hashes).toHaveLength(2);
    expect(next.last).toMatchObject({ from: sq("e2"), to: sq("e4") });
  });

  it("records captures in the capturing seat's tray, en passant included", () => {
    const afterCapture = playSan("e4 d5 exd5");
    expect(afterCapture.captured).toEqual({ p1: [1], p2: [] });
    const ep = fromFen("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
    const taken = step(ep, sanAction(ep, "exd6"));
    expect(taken.captured.p1).toEqual([1]);
    expect(fenOf(taken).split(" ")[0]).toBe("4k3/8/3P4/8/8/8/8/4K3");
  });

  it("castles on both sides, as the king's two-square move", () => {
    const state = fromFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    const legal = core.legalActions?.(state, "p1") ?? [];
    expect(legal).toContainEqual(move("e1", "g1"));
    expect(legal).toContainEqual(move("e1", "c1"));
    const after = step(state, move("e1", "g1"));
    expect(fenOf(after).split(" ")[0]).toBe("r3k2r/8/8/8/8/8/8/R4RK1");
  });

  it("offers all four promotions and nothing else on the last row", () => {
    const state = fromFen("8/P6k/8/8/8/8/8/K7 w - - 0 1");
    const legal = (core.legalActions?.(state, "p1") ?? []).filter((a) => a.to === sq("a8"));
    expect(legal.map((a) => a.promotion).sort()).toEqual([2, 3, 4, 5]);
    expect(core.isLegal(state, "p1", move("a7", "a8", 0))).toBe(false);
    expect(core.isLegal(state, "p1", move("a7", "a8", 6))).toBe(false);
    const queened = step(state, move("a7", "a8", 5));
    expect(fenOf(queened).split(" ")[0]).toBe("Q7/7k/8/8/8/8/8/K7");
    const knight = step(state, move("a7", "a8", 2));
    expect(fenOf(knight).split(" ")[0]).toBe("N7/7k/8/8/8/8/8/K7");
  });
});

describe("74 chess: illegal input", () => {
  it("rejects moves that are not legal for the piece or leave the king in check", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", move("e2", "e5"))).toBe(false);
    expect(core.isLegal(state, "p1", move("e7", "e5"))).toBe(false);
    expect(core.isLegal(state, "p1", move("e4", "e5"))).toBe(false);
    expect(core.isLegal(state, "p1", move("e2", "e4"))).toBe(true);
    // pinned bishop: moving it would expose the king
    const pinned = fromFen("4k3/8/8/8/8/8/4r3/4KB2 w - - 0 1");
    expect(core.isLegal(pinned, "p1", move("f1", "g2"))).toBe(false);
  });

  it("rejects the seat that is not to move and malformed actions", () => {
    const state = fresh();
    expect(core.isLegal(state, "p2", move("e7", "e5"))).toBe(false);
    for (const bad of [
      { from: -1, to: 20, promotion: 0 },
      { from: 12, to: 64, promotion: 0 },
      { from: 1.5, to: 18, promotion: 0 },
      { from: 12, to: 28, promotion: Number.NaN },
      { from: "e2", to: "e4", promotion: 0 },
      { from: 12, to: 28 },
      null,
      undefined,
    ]) {
      expect(core.isLegal(state, "p1", bad as never)).toBe(false);
    }
    expect(moveKey({ from: 1, to: 2, promotion: 0 })).toBe("1-2-0");
  });

  it("throws a clear error when apply gets an illegal move", () => {
    const state = fresh();
    expect(() => core.apply(state, "p1", move("e2", "e5"), rng())).toThrow(
      /cannot play .* legal move/,
    );
    expect(() => core.apply(state, "p2", move("e7", "e5"), rng())).toThrow(/p2 cannot play/);
  });
});

describe("74 chess: checkmate", () => {
  it("ends the round when a king is mated, for the seat that mated it", () => {
    const mate = playSan("e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#");
    expect(mate.status).toEqual({ kind: "checkmate", winner: 0 });
    expect(mate.winner).toBe("p1");
    expect(core.outcome(mate)).toEqual({ winner: "p1" });
    expect(core.actor(mate)).toBeNull();
    expect(core.legalActions?.(mate, mate.turn)).toEqual([]);
    expect(core.isLegal(mate, mate.turn, move("e8", "e7"))).toBe(false);
    expect(() => core.apply(mate, mate.turn, move("e8", "e7"), rng())).toThrow(/cannot play/);
  });

  it("gives the win to Black's seat for a mate by Black, whichever seat that is", () => {
    const mate = playSan("f3 e5 g4 Qh4#", fresh("p2"));
    expect(mate.status.kind).toBe("checkmate");
    expect(mate.winner).toBe("p1");
    expect(core.outcome(mate)).toEqual({ winner: "p1" });
    const other = playSan("f3 e5 g4 Qh4#");
    expect(other.winner).toBe("p2");
  });

  it("shows a check without ending the round", () => {
    const state = playSan("e4 e5 Qh5 Nc6 Qxf7+");
    expect(state.status.kind === "checkmate" || state.status.kind === "check").toBe(true);
    const check = playSan("e4 f6 Qh5+");
    expect(check.status).toEqual({ kind: "check" });
    expect(check.winner).toBeNull();
    expect(check.legal.length).toBeGreaterThan(0);
  });
});

describe("74 chess: draws", () => {
  it("is a stalemate draw when the seat to move has no move and no check", () => {
    const state = fromFen("7k/5Q2/8/8/8/8/8/K7 w - - 0 1");
    const next = step(state, move("f7", "g6"));
    expect(next.status).toEqual({ kind: "stalemate" });
    expect(next.winner).toBe("draw");
    expect(core.outcome(next)).toEqual({ winner: "draw" });
    expect(next.legal).toEqual([]);
  });

  it("is a draw by insufficient material", () => {
    const state = fromFen("4k3/8/8/8/8/8/4q3/4K1B1 w - - 0 1");
    const next = step(state, move("e1", "e2"));
    expect(next.status).toEqual({ kind: "draw", reason: "insufficient-material" });
    expect(core.outcome(next)).toEqual({ winner: "draw" });
  });

  it("is a draw by the fifty-move rule at one hundred half-moves", () => {
    const state = fromFen("4k3/8/8/8/8/8/R7/4K3 w - - 99 80");
    const next = step(state, move("a2", "a3"));
    expect(next.status).toEqual({ kind: "draw", reason: "fifty-move" });
    expect(core.outcome(next)).toEqual({ winner: "draw" });
    expect(step(fromFen("4k3/8/8/8/8/8/R7/4K3 w - - 98 80"), move("a2", "a3")).winner).toBeNull();
  });

  it("is a draw by the third occurrence of a position, and not by the second", () => {
    const shuffle = "Nf3 Nf6 Ng1 Ng8";
    const twice = playSan(shuffle);
    expect(twice.winner).toBeNull();
    expect(twice.keys.filter((key) => key === twice.keys[0])).toHaveLength(2);
    const third = playSan(`${shuffle} ${shuffle}`);
    expect(third.status).toEqual({ kind: "draw", reason: "threefold" });
    expect(core.outcome(third)).toEqual({ winner: "draw" });
    expect(playSan(`${shuffle} Nf3 Nf6 Ng1`).winner).toBeNull();
  });
});

describe("74 chess: view and determinism", () => {
  it("gives both seats the same view plus who they are, with a copy of the position", () => {
    const state = playSan("e4");
    const a = core.view(state, "p1");
    const b = core.view(state, "p2");
    expect(a.you).toBe("p1");
    expect({ ...a, you: "p2" }).toEqual(b);
    a.position.board[0] = 0;
    expect(state.position.board[0]).not.toBe(0);
    expect(squareName(a.last?.to ?? 0)).toBe("e4");
  });

  it("replays to the same position from the same seed and inputs", () => {
    expect(fenOf(randomPosition(7, 40))).toBe(fenOf(randomPosition(7, 40)));
    expect(fenOf(randomPosition(8, 40))).not.toBe(fenOf(randomPosition(7, 40)));
  });

  it("plays random games to a decided round: mate or a draw", () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 25; seed += 1) {
      const state = randomPosition(seed, 3000);
      expect(core.outcome(state)).not.toBeNull();
      kinds.add(state.status.kind);
    }
    expect(kinds.size).toBeGreaterThan(1);
  });
});
