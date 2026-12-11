import { describe, expect, it } from "vitest";
import { BOOK_FULL, chooseMove, getPersona, PERSONAS } from "../src/ai/personas";
import { MATE, search } from "../src/ai/search";
import { createPosition } from "../src/fen";
import { legalMoves } from "../src/movegen";
import { mulberry32 } from "../src/rng";
import { sameMove } from "../src/types";
import { MATE_IN_ONE, moveName, mustParse } from "./helpers/positions";

interface Row {
  id: string;
  tier: string;
  strength: number;
  maxDepth: number;
  quiescenceDepth: number;
  killers: boolean;
  history: boolean;
  checkExtension: boolean;
  iterative: boolean;
  transposition: boolean;
  extras: boolean;
  noise: number;
  pickMargin: number;
  nodeBudget: number;
  bookPlies: number;
}

const TABLE: readonly Row[] = [
  {
    id: "pip",
    tier: "Novice",
    strength: 600,
    maxDepth: 1,
    quiescenceDepth: 0,
    killers: false,
    history: false,
    checkExtension: false,
    iterative: false,
    transposition: false,
    extras: false,
    noise: 150,
    pickMargin: 200,
    nodeBudget: 500,
    bookPlies: 4,
  },
  {
    id: "odette",
    tier: "Club",
    strength: 1000,
    maxDepth: 2,
    quiescenceDepth: 2,
    killers: true,
    history: false,
    checkExtension: false,
    iterative: false,
    transposition: false,
    extras: false,
    noise: 60,
    pickMargin: 80,
    nodeBudget: 5000,
    bookPlies: 6,
  },
  {
    id: "ravi",
    tier: "Tactician",
    strength: 1350,
    maxDepth: 3,
    quiescenceDepth: 12,
    killers: true,
    history: false,
    checkExtension: true,
    iterative: false,
    transposition: false,
    extras: false,
    noise: 25,
    pickMargin: 30,
    nodeBudget: 40000,
    bookPlies: 8,
  },
  {
    id: "ingrid",
    tier: "Candidate",
    strength: 1700,
    maxDepth: 4,
    quiescenceDepth: 12,
    killers: true,
    history: true,
    checkExtension: true,
    iterative: true,
    transposition: false,
    extras: false,
    noise: 8,
    pickMargin: 10,
    nodeBudget: 200000,
    bookPlies: 10,
  },
  {
    id: "cordelia",
    tier: "Master",
    strength: 2000,
    maxDepth: 5,
    quiescenceDepth: 12,
    killers: true,
    history: true,
    checkExtension: true,
    iterative: true,
    transposition: true,
    extras: true,
    noise: 0,
    pickMargin: 0,
    nodeBudget: 600000,
    bookPlies: BOOK_FULL,
  },
];

describe("persona parameters", () => {
  it("matches the table in content-plan.md exactly", () => {
    expect(PERSONAS).toHaveLength(5);
    for (const [index, row] of TABLE.entries()) {
      const persona = PERSONAS[index];
      expect(persona).toBeDefined();
      if (!persona) continue;
      expect(persona.id).toBe(row.id);
      expect(persona.tier).toBe(row.tier);
      expect(persona.strength).toBe(row.strength);
      expect(persona.maxDepth).toBe(row.maxDepth);
      expect(persona.quiescenceDepth).toBe(row.quiescenceDepth);
      expect(persona.killers).toBe(row.killers);
      expect(persona.history).toBe(row.history);
      expect(persona.checkExtension).toBe(row.checkExtension);
      expect(persona.iterative).toBe(row.iterative);
      expect(persona.transposition).toBe(row.transposition);
      expect(persona.extras).toBe(row.extras);
      expect(persona.noise).toBe(row.noise);
      expect(persona.pickMargin).toBe(row.pickMargin);
      expect(persona.nodeBudget).toBe(row.nodeBudget);
      expect(persona.bookPlies).toBe(row.bookPlies);
    }
  });

  it("names the five opponents", () => {
    expect(PERSONAS.map((persona) => persona.name)).toEqual([
      "Pip Marlowe",
      "Odette Vance",
      "Ravi Okafor",
      "Ingrid Solheim",
      "Dame Cordelia Hart",
    ]);
  });
});

describe("root noise and pick margin", () => {
  const position = createPosition();
  const pip = getPersona("pip");
  const exact = search(position, legalMoves(position), { ...pip, margin: 100000 }, mulberry32(1));
  const scoreOf = (name: string) =>
    exact.scores.find((entry) => moveName(entry.move) === name)?.score;
  const best = Math.max(...exact.scores.map((entry) => entry.score));

  it("varies the Pip move across seeds but never beyond the margin", () => {
    const chosen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const move = chooseMove(position, pip, seed);
      expect(move).not.toBeNull();
      if (!move) continue;
      const name = moveName(move);
      chosen.add(name);
      expect(scoreOf(name) ?? -Infinity).toBeGreaterThanOrEqual(best - pip.pickMargin);
    }
    expect(chosen.size).toBeGreaterThanOrEqual(3);
  });

  it("holds for the other noisy tiers", () => {
    for (const id of ["odette", "ravi"] as const) {
      const persona = getPersona(id);
      const reference = search(
        position,
        legalMoves(position),
        { ...persona, margin: 100000 },
        mulberry32(1),
      );
      const top = Math.max(...reference.scores.map((entry) => entry.score));
      for (let seed = 1; seed <= 12; seed++) {
        const move = chooseMove(position, persona, seed);
        const score = reference.scores.find((entry) => move && sameMove(entry.move, move))?.score;
        expect(score ?? -Infinity).toBeGreaterThanOrEqual(top - persona.pickMargin);
      }
    }
  });

  it("gives Cordelia no noise: a clear best move never changes with the seed", () => {
    const tactical = mustParse(MATE_IN_ONE[3] ?? "");
    const cordelia = getPersona("cordelia");
    const moves = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      const move = chooseMove(tactical, cordelia, seed);
      if (move) moves.add(moveName(move));
    }
    expect([...moves]).toEqual(["g5f7"]);
  });

  it("never lets noise hide a forced mate", () => {
    const mate = mustParse(MATE_IN_ONE[1] ?? "");
    const odette = getPersona("odette");
    for (let seed = 1; seed <= 20; seed++) {
      const move = chooseMove(mate, odette, seed);
      expect(move && moveName(move)).toBe("h5f7");
    }
    const result = search(mate, legalMoves(mate), { ...odette, margin: 0 }, mulberry32(1));
    expect(Math.max(...result.scores.map((entry) => entry.score))).toBe(MATE - 1);
  });
});
