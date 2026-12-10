import {
  type Book,
  chooseMove,
  clonePosition,
  legalMoves,
  type Move,
  mulberry32,
  type Persona,
  type Position,
  personaBook,
  search,
} from "@web-games/chess-core";
import type { Timing } from "../app/AppContext";

export const DRAW_MIN_FULLMOVE = 30;
export const DRAW_MAX_CENTIPAWNS = 40;

export interface ThinkInput {
  readonly position: Position;
  readonly persona: Persona;
  readonly seed: number;
  readonly history: readonly number[];
}

export interface AiRunner {
  think(input: ThinkInput): Promise<Move | null>;
  evaluateForAi(input: ThinkInput): number;
}

export const moveSeed = (seed: number, ply: number): number =>
  (Math.imul(ply + 1, 0x9e3779b1) ^ seed) >>> 0;

export const createAiRunner = (
  timing: Pick<Timing, "aiDelayMs" | "wait">,
  bookFor: (persona: Persona) => Book | undefined = (persona) => personaBook(persona.id),
): AiRunner => ({
  async think(input) {
    await timing.wait(timing.aiDelayMs(input.persona.strength));
    return chooseMove(
      input.position,
      input.persona,
      moveSeed(input.seed, input.history.length),
      bookFor(input.persona),
      input.history,
    );
  },
  evaluateForAi(input) {
    const work = clonePosition(input.position);
    const moves = legalMoves(work);
    if (moves.length === 0) return 0;
    const result = search(work, moves, input.persona, mulberry32(input.seed), input.history);
    const best = Math.max(...result.scores.map((entry) => entry.score));
    return -best;
  },
});
