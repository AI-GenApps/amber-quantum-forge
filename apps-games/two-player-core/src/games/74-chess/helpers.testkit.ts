import { type Move, parseFen, parseSan, toFen } from "@web-games/chess-core";
import type { Seat } from "../../match/seats";
import { type ChessAction, type ChessState, core } from "./index";
import { actionOf, fromPosition } from "./rules";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): ChessState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** A state from a FEN, with `white` playing White. */
export const fromFen = (fen: string, white: Seat = "p1"): ChessState => {
  const parsed = parseFen(fen);
  if (!parsed.ok) throw new Error(`bad test FEN ${fen}: ${parsed.error.message}`);
  return fromPosition(parsed.position, white);
};

export const fenOf = (state: ChessState): string => toFen(state.position);

/** The action for a move written in algebraic notation, such as "Nf3" or "e8=Q". */
export const sanAction = (state: ChessState, san: string): ChessAction => {
  const parsed = parseSan(state.position, san);
  if (!parsed.ok) throw new Error(`bad test move ${san}: ${parsed.error.message}`);
  return actionOf(parsed.move as Move);
};

export const step = (state: ChessState, action: ChessAction): ChessState =>
  core.apply(state, state.turn, action, { rng: createRng(0) });

/** Plays moves in algebraic notation, each by the seat to move. */
export const playSan = (moves: string, from: ChessState = fresh()): ChessState =>
  moves
    .split(/\s+/)
    .filter(Boolean)
    .reduce((state, san) => step(state, sanAction(state, san)), from);

/** Plays random legal moves for `plies` plies or until the round is decided. */
export const randomPosition = (seed: number, plies: number): ChessState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && core.outcome(state) === null; i += 1) {
    const action = rng.pick(core.legalActions?.(state, state.turn) ?? []);
    state = core.apply(state, state.turn, action, { rng });
  }
  return state;
};
