import { chooseMove, getPersona, type PersonaId, personaBook } from "@web-games/chess-core";
import type { Bot, LevelTable } from "../../bot/types";
import type { GridView } from "../../kits/grid";
import { actionOf, type ChessAction, type ChessState } from "./rules";

export type ChessView = GridView<ChessState>;

/** Which chess-core persona plays each level; no persona name or portrait is shown in this app. */
export const CHESS_PERSONAS: LevelTable<PersonaId> = {
  1: "pip",
  2: "ravi",
  3: "ingrid",
};

/**
 * Bot class H, the search that already exists in chess-core: the persona's depth, quiescence,
 * noise and node budget per level, with its opening book and the position hashes so it sees
 * repetition. The seed comes from the bot's own generator. It reads only its view and answers
 * with the `{ from, to, promotion }` a touch would make.
 */
export const chessBot: Bot<ChessView, ChessAction> = {
  pick(view, rng, level) {
    if (view.winner !== null || view.legal.length === 0) {
      throw new Error("chess bot: no legal move in this position");
    }
    const persona = getPersona(CHESS_PERSONAS[level]);
    const seed = rng.int(0x7fffffff);
    const move = chooseMove(view.position, persona, seed, personaBook(persona.id), view.hashes);
    if (move === null) throw new Error("chess bot: the search found no move");
    return actionOf(move);
  },
};
