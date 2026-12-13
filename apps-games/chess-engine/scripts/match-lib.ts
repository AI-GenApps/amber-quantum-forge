import {
  chooseMove,
  createGame,
  getPersona,
  type Move,
  type PersonaId,
  squareName,
} from "@web-games/chess-core";
import { moveToUci } from "../src/notation";
import { Searcher } from "../src/searcher";

// Ten opening lines (UCI) shared by every match: each is played twice, once per colour.
export const OPENINGS: readonly string[] = [
  "e2e4 e7e5 g1f3 b8c6 f1b5",
  "e2e4 c7c5 g1f3 d7d6 d2d4",
  "d2d4 d7d5 c2c4 e7e6 b1c3",
  "d2d4 g8f6 c2c4 g7g6 b1c3",
  "c2c4 e7e5 b1c3 g8f6 g1f3",
  "e2e4 e7e6 d2d4 d7d5 b1c3",
  "e2e4 c7c6 d2d4 d7d5 b1c3",
  "g1f3 d7d5 g2g3 g8f6 f1g2",
  "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5",
  "d2d4 g8f6 g1f3 e7e6 c1g5",
];

export interface GameRecord {
  readonly index: number;
  readonly opening: string;
  readonly engineWhite: boolean;
  readonly result: "win" | "draw" | "loss";
  readonly reason: string;
  readonly plies: number;
}

export const uciOf = (move: Move): string =>
  squareName(move.from) +
  squareName(move.to) +
  (move.promotion ? " pnbrqk".charAt(move.promotion) : "");

export interface MatchOptions {
  readonly opponent: PersonaId;
  readonly movetime: number;
  readonly maxPlies: number;
}

export const playGame = async (index: number, options: MatchOptions): Promise<GameRecord> => {
  const opening = OPENINGS[index >> 1] as string;
  const engineWhite = (index & 1) === 0;
  const persona = getPersona(options.opponent);
  const game = createGame();
  const searcher = new Searcher(32);
  searcher.newGame();
  const played: string[] = [];
  const play = (text: string): boolean => {
    const found = game.legalMoves().find((move) => uciOf(move) === text);
    if (!found || !game.play(found).ok) return false;
    played.push(text);
    return true;
  };
  for (const text of opening.split(" ")) {
    if (!play(text)) throw new Error(`opening move ${text} is illegal`);
  }
  let reason = "ply limit";
  let outcome: "win" | "draw" | "loss" = "draw";
  while (game.history().length < options.maxPlies) {
    const status = game.status();
    if (status.kind === "checkmate") {
      const engineWon = (status.winner === 0) === engineWhite;
      outcome = engineWon ? "win" : "loss";
      reason = "checkmate";
      break;
    }
    if (status.kind === "stalemate" || status.kind === "draw") {
      reason = status.kind === "draw" ? status.reason : "stalemate";
      break;
    }
    const whiteToMove = game.position().turn === 0;
    if (whiteToMove === engineWhite) {
      searcher.setFen(game.initialFen);
      for (const text of played) searcher.playUci(text);
      const result = await searcher.search({ movetime: options.movetime });
      const text = result.bestMove === 0 ? "" : moveToUci(result.bestMove, false);
      if (result.bestMove === 0 || !play(text)) {
        outcome = "loss";
        reason = `engine produced an unplayable move ${text}`;
        break;
      }
    } else {
      const move = chooseMove(
        game.position(),
        persona,
        1000 + index * 7 + game.history().length,
        undefined,
        game.hashes(),
      );
      if (!move) break;
      if (!play(uciOf(move))) throw new Error("opponent produced an illegal move");
    }
  }
  return { index, opening, engineWhite, result: outcome, reason, plies: game.history().length };
};

export const score = (records: readonly GameRecord[]): { points: number; total: number } => ({
  points: records.reduce(
    (sum, r) => sum + (r.result === "win" ? 1 : r.result === "draw" ? 0.5 : 0),
    0,
  ),
  total: records.length,
});
