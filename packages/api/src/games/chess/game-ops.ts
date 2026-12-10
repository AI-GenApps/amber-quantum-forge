import {
  type Color,
  createGame,
  exportPgn,
  type Game,
  type GameStatus,
  type Move,
  moveFromCoordinate,
} from "@web-games/chess-core";
import type { ChessColor, ChessEndReason, ChessMatchRecord, ChessResult } from "./contracts";

/// Glue between a stored match row and the chess-core rules engine.

export const UCI_PATTERN = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

export const movesOf = (match: Pick<ChessMatchRecord, "movesUci">): string[] =>
  match.movesUci === "" ? [] : match.movesUci.split(" ");

export const plyOf = (match: Pick<ChessMatchRecord, "movesUci">): number =>
  match.movesUci === "" ? 0 : match.movesUci.split(" ").length;

export const colorToMove = (match: Pick<ChessMatchRecord, "movesUci">): ChessColor =>
  plyOf(match) % 2 === 0 ? "white" : "black";

export const toCoreColor = (color: ChessColor): Color => (color === "white" ? 0 : 1);
export const otherColor = (color: ChessColor): ChessColor =>
  color === "white" ? "black" : "white";

export const colorOf = (match: ChessMatchRecord, uid: string): ChessColor | null =>
  match.whiteUid === uid ? "white" : match.blackUid === uid ? "black" : null;

/** Replays the stored moves into a fresh rules engine (repetition counts need the history). */
export const replay = (match: Pick<ChessMatchRecord, "movesUci">): Game => {
  const game = createGame();
  for (const uci of movesOf(match)) {
    const move = moveFromCoordinate(game.position(), uci);
    const played = move ? game.play(move) : null;
    if (!played?.ok) throw new Error(`stored chess move is not replayable: ${uci}`);
  }
  return game;
};

export const parseUci = (game: Game, uci: string): Move | null =>
  UCI_PATTERN.test(uci) ? moveFromCoordinate(game.position(), uci) : null;

export interface GameEnd {
  result: ChessResult;
  reason: ChessEndReason;
}

/** The rules engine's verdict after a move, or null while the game goes on. */
export const endOfGame = (status: GameStatus): GameEnd | null => {
  switch (status.kind) {
    case "checkmate":
      return { result: status.winner === 0 ? "1-0" : "0-1", reason: "checkmate" };
    case "stalemate":
      return { result: "1/2-1/2", reason: "stalemate" };
    case "draw":
      return {
        result: "1/2-1/2",
        reason:
          status.reason === "insufficient-material"
            ? "insufficient_material"
            : status.reason === "fifty-move"
              ? "fifty_move"
              : "threefold",
      };
    default:
      return null;
  }
};

export const buildPgn = (
  game: Game,
  tags: { white: string; black: string; date: Date },
  result: ChessResult | "*",
): string =>
  exportPgn(game, {
    result,
    tags: {
      Event: "Shatranj Royale online",
      Site: "online",
      Date: tags.date.toISOString().slice(0, 10).replaceAll("-", "."),
      Round: "-",
      White: tags.white,
      Black: tags.black,
    },
  });
