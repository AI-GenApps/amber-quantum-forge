import { legalMoves } from "../movegen";
import { mulberry32 } from "../rng";
import { clonePosition, type Move, type Position } from "../types";
import { type Book, selectBookMove } from "./book";
import { type SearchConfig, search } from "./search";
import { MATE_BOUND } from "./state";

export type PersonaId = "pip" | "odette" | "ravi" | "ingrid" | "cordelia";

export const BOOK_FULL = 1000;
export const QUIESCENCE_FULL = 12;

export interface Persona extends SearchConfig {
  readonly id: PersonaId;
  readonly name: string;
  readonly tier: string;
  readonly strength: number;
  readonly noise: number;
  readonly pickMargin: number;
  readonly bookPlies: number;
}

const persona = (
  id: PersonaId,
  name: string,
  tier: string,
  strength: number,
  rest: Omit<Persona, "id" | "name" | "tier" | "strength" | "margin">,
): Persona => ({ id, name, tier, strength, ...rest, margin: rest.pickMargin });

export const PERSONAS: readonly Persona[] = [
  persona("pip", "Pip Marlowe", "Novice", 600, {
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
  }),
  persona("odette", "Odette Vance", "Club", 1000, {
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
  }),
  persona("ravi", "Ravi Okafor", "Tactician", 1350, {
    maxDepth: 3,
    quiescenceDepth: QUIESCENCE_FULL,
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
  }),
  persona("ingrid", "Ingrid Solheim", "Candidate", 1700, {
    maxDepth: 4,
    quiescenceDepth: QUIESCENCE_FULL,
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
  }),
  persona("cordelia", "Dame Cordelia Hart", "Master", 2000, {
    maxDepth: 5,
    quiescenceDepth: QUIESCENCE_FULL,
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
  }),
];

export const getPersona = (id: PersonaId): Persona => {
  const found = PERSONAS.find((entry) => entry.id === id);
  if (!found) throw new RangeError(`unknown persona ${id}`);
  return found;
};

export const chooseMove = (
  position: Position,
  chosen: Persona,
  seed: number,
  book?: Book,
  history: readonly number[] = [],
): Move | null => {
  const work = clonePosition(position);
  const moves = legalMoves(work);
  const only = moves[0];
  if (only === undefined) return null;
  if (moves.length === 1) return only;
  const rng = mulberry32(seed);
  if (book) {
    const fromBook = selectBookMove(book, work, chosen.bookPlies, rng);
    if (fromBook) return fromBook;
  }
  const result = search(work, moves, chosen, rng, history);
  const best = Math.max(...result.scores.map((entry) => entry.score));
  const mating = best > MATE_BOUND;
  const margin = mating ? 0 : chosen.pickMargin;
  const noise = mating ? 0 : chosen.noise;
  const candidates = result.scores.filter((entry) => entry.score >= best - margin);
  let pick = candidates[0];
  let pickValue = Number.NEGATIVE_INFINITY;
  for (const entry of candidates) {
    const value = entry.score + (noise > 0 ? (rng() * 2 - 1) * noise : rng() * 0.5);
    if (value > pickValue) {
      pickValue = value;
      pick = entry;
    }
  }
  return pick?.move ?? only;
};
