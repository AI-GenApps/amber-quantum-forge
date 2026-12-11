import { describe, expect, it } from "vitest";
import { chooseMove, getPersona, PERSONAS } from "../src/ai/personas";
import type { SearchConfig } from "../src/ai/search";
import { MATE, search } from "../src/ai/search";
import { createPosition, toFen } from "../src/fen";
import { legalMoves } from "../src/movegen";
import { mulberry32 } from "../src/rng";
import { clonePosition, sameMove } from "../src/types";
import { matingMoves } from "./helpers/mate";
import { MATE_IN_ONE, MATE_IN_TWO, moveName, mustParse, randomPlayout } from "./helpers/positions";

const deep = PERSONAS.filter((persona) => persona.maxDepth >= 2);
const slow = process.env.CHESS_FAST === "1" ? it.skip : it;

describe("mate finding", () => {
  it.each(MATE_IN_ONE)("the fixture %s has a mate in one", (fen) => {
    expect(matingMoves(mustParse(fen), 1).length).toBeGreaterThan(0);
  });

  it.each(MATE_IN_ONE)("every tier of depth 2 or more mates in one: %s", (fen) => {
    const position = mustParse(fen);
    const mates = matingMoves(position, 1);
    for (const persona of deep) {
      const move = chooseMove(position, persona, 7);
      expect(move && mates.some((mate) => sameMove(mate, move))).toBe(true);
    }
  });

  it.each(MATE_IN_TWO)("the fixture %s has a mate in two and none in one", (fen) => {
    const position = mustParse(fen);
    expect(matingMoves(position, 1)).toHaveLength(0);
    expect(matingMoves(position, 2).length).toBeGreaterThan(0);
  });

  it.each(MATE_IN_TWO)("depth four and deeper find the mate in two: %s", (fen) => {
    const position = mustParse(fen);
    const mates = matingMoves(position, 2);
    for (const persona of PERSONAS.filter((entry) => entry.maxDepth >= 4)) {
      const move = chooseMove(position, persona, 11);
      expect(move && mates.some((mate) => sameMove(mate, move))).toBe(true);
    }
  });

  it("scores a mate in one near the mate value", () => {
    const position = mustParse(MATE_IN_ONE[0] ?? "");
    const result = search(
      position,
      legalMoves(position),
      { ...getPersona("ravi"), margin: 0 },
      mulberry32(1),
    );
    expect(Math.max(...result.scores.map((entry) => entry.score))).toBe(MATE - 1);
  });
});

describe("determinism and legality", () => {
  it("returns the same move for the same position, persona and seed", () => {
    const positions = randomPlayout(5, 40, createPosition());
    for (const index of [4, 12, 25, 33]) {
      const position = positions[index];
      if (!position) continue;
      for (const persona of PERSONAS.slice(0, 4)) {
        const first = chooseMove(position, persona, 99);
        const second = chooseMove(position, persona, 99);
        expect(first && second && sameMove(first, second)).toBe(true);
      }
    }
  });

  it("leaves the input position untouched", () => {
    const position = mustParse(
      "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    );
    const before = toFen(position);
    const hash = position.hash;
    chooseMove(position, getPersona("ravi"), 4);
    expect(toFen(position)).toBe(before);
    expect(position.hash).toBe(hash);
  });

  it("never plays an illegal move over 2,000 random positions", () => {
    const tiny: readonly SearchConfig[] = [
      { ...getPersona("pip"), nodeBudget: 300 },
      { ...getPersona("odette"), nodeBudget: 700 },
      { ...getPersona("ravi"), nodeBudget: 900 },
      { ...getPersona("ingrid"), nodeBudget: 1200, maxDepth: 3 },
      { ...getPersona("cordelia"), nodeBudget: 1200, maxDepth: 3 },
    ];
    const rng = mulberry32(2024);
    let checked = 0;
    for (let game = 0; game < 60; game++) {
      const positions = randomPlayout(1000 + game, 90, createPosition());
      for (let i = 0; i < positions.length && checked < 2000; i += 2) {
        const position = positions[i];
        if (!position) continue;
        const legal = legalMoves(position);
        if (legal.length === 0) break;
        const config = tiny[checked % tiny.length] ?? getPersona("pip");
        const persona = { ...getPersona("pip"), ...config };
        const move = chooseMove(position, persona, Math.floor(rng() * 1e9));
        expect(move && legal.some((candidate) => sameMove(candidate, move))).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(2000);
  });

  it("returns null without legal moves and the only move when forced", () => {
    expect(
      chooseMove(mustParse("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"), getPersona("ravi"), 1),
    ).toBeNull();
    const forced = chooseMove(mustParse("k7/8/8/8/8/8/8/KR6 b - - 0 1"), getPersona("ravi"), 1);
    expect(forced && moveName(forced)).toBe("a8a7");
  });
});

describe("node budget", () => {
  const fens = [
    createPosition(),
    mustParse("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1"),
    mustParse("r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10"),
    mustParse("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1"),
  ];

  it("never exceeds the budget by more than one node per ply", () => {
    for (const persona of PERSONAS.slice(0, 4)) {
      for (const position of fens) {
        const result = search(
          clonePosition(position),
          legalMoves(position),
          persona,
          mulberry32(3),
        );
        expect(result.nodes).toBeLessThanOrEqual(persona.nodeBudget + 64);
        expect(result.scores.length).toBeGreaterThan(0);
      }
    }
  });

  it("stops at a tiny budget and still returns a legal move", () => {
    const position = fens[1] ?? createPosition();
    const config: SearchConfig = { ...getPersona("ingrid"), nodeBudget: 60, margin: 0 };
    const result = search(clonePosition(position), legalMoves(position), config, mulberry32(1));
    expect(result.aborted).toBe(true);
    expect(result.nodes).toBeLessThanOrEqual(61);
    const move = result.scores[0]?.move;
    expect(move && legalMoves(position).some((candidate) => sameMove(candidate, move))).toBe(true);
  });

  slow("the master search of the start position fits its budget and time guard", () => {
    const position = createPosition();
    const master = getPersona("cordelia");
    const started = performance.now();
    const result = search(position, legalMoves(position), master, mulberry32(1));
    expect(performance.now() - started).toBeLessThan(10000);
    expect(result.nodes).toBeLessThanOrEqual(master.nodeBudget + 64);
  });
});

describe("quiescence", () => {
  const fen = "4k3/8/4b3/3p4/8/8/3Q4/4K3 w - - 0 1";
  const base: SearchConfig = {
    ...getPersona("ravi"),
    maxDepth: 1,
    checkExtension: false,
    margin: 0,
    nodeBudget: 100000,
  };

  const best = (config: SearchConfig): string => {
    const position = mustParse(fen);
    const result = search(position, legalMoves(position), config, mulberry32(1));
    const top = [...result.scores].sort((a, b) => b.score - a.score)[0];
    return top ? moveName(top.move) : "";
  };

  it("without quiescence a depth-one search grabs the defended pawn", () => {
    expect(best({ ...base, quiescenceDepth: 0 })).toBe("d2d5");
  });

  it("with quiescence it sees the recapture and declines", () => {
    expect(best({ ...base, quiescenceDepth: 12 })).not.toBe("d2d5");
  });
});

describe("search features", () => {
  it("agrees on the best score with and without a transposition table", () => {
    const position = mustParse(
      "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10",
    );
    const config: SearchConfig = {
      ...getPersona("ingrid"),
      maxDepth: 3,
      margin: 0,
      nodeBudget: 500000,
    };
    const plain = search(clonePosition(position), legalMoves(position), config, mulberry32(1));
    const cached = search(
      clonePosition(position),
      legalMoves(position),
      { ...config, transposition: true },
      mulberry32(1),
    );
    const top = (scores: readonly { score: number }[]) => Math.max(...scores.map((s) => s.score));
    expect(top(cached.scores)).toBe(top(plain.scores));
  });

  it("treats a move that repeats an earlier position as a draw", () => {
    const start = mustParse("7k/8/8/8/8/8/Q7/K7 w - - 4 60");
    const after = clonePosition(start);
    const shift = legalMoves(after).find((move) => moveName(move) === "a2a3");
    expect(shift).toBeDefined();
    if (!shift) return;
    const winning: SearchConfig = { ...getPersona("ravi"), margin: 100000, maxDepth: 2 };
    const fresh = search(clonePosition(start), legalMoves(start), winning, mulberry32(1));
    const freshScore = fresh.scores.find((entry) => moveName(entry.move) === "a2a3")?.score ?? 0;
    expect(freshScore).toBeGreaterThan(500);
    const fenAfter = mustParse("7k/8/8/8/8/Q7/8/K7 b - - 5 60");
    const looped = search(clonePosition(start), legalMoves(start), winning, mulberry32(1), [
      fenAfter.hash,
    ]);
    const loopedScore = looped.scores.find((entry) => moveName(entry.move) === "a2a3")?.score;
    expect(Math.abs(loopedScore ?? 1)).toBe(0);
  });
});
