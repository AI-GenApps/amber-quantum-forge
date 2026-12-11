import { describe, expect, it } from "vitest";
import { createGame } from "../src/game";
import { importPgn } from "../src/pgn";
import {
  addFinishedGame,
  buildHistoryRecord,
  type HistoryRecord,
  historySans,
  pgnDate,
} from "../src/progress/history";
import { mulberry32, nextInt } from "../src/rng";
import { BLACK, WHITE } from "../src/types";

const DATE = { year: 2026, month: 3, day: 9 };

const record = (id: string): HistoryRecord => ({
  id,
  pgn: "",
  result: "1-0",
  date: "2026-03-09",
  opponent: "pip",
  playerColor: WHITE,
  moves: 10,
  rated: true,
  ratingChange: 8,
});

const randomGame = (seed: number, plies: number) => {
  const game = createGame();
  const rng = mulberry32(seed);
  for (let i = 0; i < plies; i++) {
    const moves = game.legalMoves();
    const pick = moves[nextInt(rng, moves.length)];
    if (!pick || !game.play(pick).ok) break;
  }
  return game;
};

describe("addFinishedGame", () => {
  it("keeps the newest first and caps the list at 30, dropping the oldest", () => {
    let history: HistoryRecord[] = [];
    for (let index = 0; index < 31; index++)
      history = addFinishedGame(history, record(`g${index}`));
    expect(history).toHaveLength(30);
    expect(history[0]?.id).toBe("g30");
    expect(history[29]?.id).toBe("g1");
    expect(history.some((entry) => entry.id === "g0")).toBe(false);
  });

  it("replaces an entry with the same id instead of duplicating it", () => {
    const first = addFinishedGame([], record("a"));
    const second = addFinishedGame(first, { ...record("a"), moves: 40 });
    expect(second).toHaveLength(1);
    expect(second[0]?.moves).toBe(40);
  });

  it("never mutates the previous list", () => {
    const before = [record("a")];
    addFinishedGame(before, record("b"));
    expect(before).toHaveLength(1);
  });
});

describe("buildHistoryRecord", () => {
  it("stores the PGN with result, date, opponent and move count", () => {
    const game = randomGame(5, 31);
    const built = buildHistoryRecord(game, {
      id: "g1",
      date: DATE,
      opponent: "ravi",
      playerColor: BLACK,
      rated: true,
      ratingChange: -12,
    });
    expect(built).toMatchObject({
      id: "g1",
      date: "2026-03-09",
      opponent: "ravi",
      playerColor: BLACK,
      moves: Math.ceil(game.history().length / 2),
      rated: true,
      ratingChange: -12,
    });
    expect(built.pgn).toContain('[Date "2026.03.09"]');
    expect(built.pgn).toContain('[Black "Player"]');
    expect(built.pgn).toContain('[White "Ravi Okafor"]');
    expect(pgnDate(DATE)).toBe("2026.03.09");
  });

  it("writes a resignation as the opponent's win", () => {
    const game = randomGame(3, 6);
    const built = buildHistoryRecord(game, {
      id: "g2",
      date: DATE,
      opponent: "pip",
      playerColor: WHITE,
      result: "0-1",
    });
    expect(built.result).toBe("0-1");
    expect(built.pgn.trimEnd().endsWith("0-1")).toBe(true);
    expect(built.rated).toBe(false);
    expect(built.ratingChange).toBeNull();
  });

  it("names both players in pass-and-play", () => {
    const built = buildHistoryRecord(randomGame(1, 4), {
      id: "p",
      date: DATE,
      opponent: "pass",
      playerColor: WHITE,
    });
    expect(built.pgn).toContain('[White "Player 1"]');
    expect(built.pgn).toContain('[Event "Pass and play"]');
  });
});

describe("PGN round trip", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])("re-imports game %i to the same move list", (seed) => {
    const game = randomGame(seed, 20 + seed * 9);
    const built = buildHistoryRecord(game, {
      id: `g${seed}`,
      date: DATE,
      opponent: "odette",
      playerColor: WHITE,
    });
    const sans = game.history().map((entry) => entry.san);
    expect(historySans(built)).toEqual(sans);
    const imported = importPgn(built.pgn);
    expect(imported.ok && imported.game.fen()).toBe(game.fen());
  });

  it("returns null for a damaged PGN", () => {
    expect(historySans({ ...record("x"), pgn: "[Event" })).toBeNull();
    expect(historySans({ ...record("x"), pgn: "1. e4 e4" })).toBeNull();
  });
});
