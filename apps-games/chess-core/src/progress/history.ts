import { getPersona, type PersonaId } from "../ai/personas";
import type { LocalDate } from "../daily";
import { HISTORY_LIMIT } from "../economy";
import type { Game, GameResultToken } from "../game";
import { exportPgn, importPgn } from "../pgn";
import { type Color, WHITE } from "../types";
import { fullMoves } from "./stats";

export type HistoryOpponent = PersonaId | "pass";

export interface HistoryRecord {
  readonly id: string;
  readonly pgn: string;
  readonly result: GameResultToken;
  readonly date: string;
  readonly opponent: HistoryOpponent;
  readonly playerColor: Color;
  readonly moves: number;
  readonly rated: boolean;
  readonly ratingChange: number | null;
}

export interface HistoryMeta {
  readonly id: string;
  readonly date: LocalDate;
  readonly opponent: HistoryOpponent;
  readonly playerColor: Color;
  readonly result?: GameResultToken;
  readonly rated?: boolean;
  readonly ratingChange?: number | null;
}

const pad = (value: number, width: number): string => String(value).padStart(width, "0");

export const pgnDate = (date: LocalDate): string =>
  `${pad(date.year, 4)}.${pad(date.month, 2)}.${pad(date.day, 2)}`;

const names = (meta: HistoryMeta): { white: string; black: string; event: string } => {
  if (meta.opponent === "pass") {
    return { white: "Player 1", black: "Player 2", event: "Pass and play" };
  }
  const persona = getPersona(meta.opponent).name;
  const human = "Player";
  const white = meta.playerColor === WHITE ? human : persona;
  const black = meta.playerColor === WHITE ? persona : human;
  return { white, black, event: `${meta.rated ? "Rated" : "Casual"} game vs ${persona}` };
};

export const buildHistoryRecord = (game: Game, meta: HistoryMeta): HistoryRecord => {
  const result = meta.result ?? game.result();
  const who = names(meta);
  const pgn = exportPgn(game, {
    result,
    tags: {
      Event: who.event,
      Site: "Chess",
      Date: pgnDate(meta.date),
      White: who.white,
      Black: who.black,
    },
  });
  return {
    id: meta.id,
    pgn,
    result,
    date: `${pad(meta.date.year, 4)}-${pad(meta.date.month, 2)}-${pad(meta.date.day, 2)}`,
    opponent: meta.opponent,
    playerColor: meta.playerColor,
    moves: fullMoves(game.history().length),
    rated: meta.rated ?? false,
    ratingChange: meta.ratingChange ?? null,
  };
};

export const addFinishedGame = (
  history: readonly HistoryRecord[],
  record: HistoryRecord,
): HistoryRecord[] =>
  [record, ...history.filter((entry) => entry.id !== record.id)].slice(0, HISTORY_LIMIT);

export const historySans = (record: HistoryRecord): string[] | null => {
  const imported = importPgn(record.pgn);
  return imported.ok ? imported.game.history().map((entry) => entry.san) : null;
};
