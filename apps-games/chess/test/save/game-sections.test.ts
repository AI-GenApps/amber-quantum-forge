import {
  addFinishedGame,
  buildHistoryRecord,
  createGame,
  type HistoryRecord,
} from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { defaultSave, validateSave } from "../../src/save/schema";
import type { ChessSave } from "../../src/save/types";

const sampleRecord = (id: string): HistoryRecord => {
  const game = createGame();
  game.play("e4");
  game.play("e5");
  return buildHistoryRecord(game, {
    id,
    date: { year: 2026, month: 12, day: 1 },
    opponent: "odette",
    playerColor: 0,
    result: "1/2-1/2",
  });
};

const richSave = (): ChessSave => ({
  ...defaultSave(),
  rating: { rating: 1043, ratedGames: 31, peak: 1100 },
  puzzles: {
    "c1-01": { stars: 3, bestSeconds: 12.5, attempts: 2, wrongMoves: 1 },
    "c1-02": { stars: 2, bestSeconds: null, attempts: 1, wrongMoves: 0 },
  },
  daily: {
    streak: {
      current: 4,
      longest: 9,
      lastDay: "2026-12-09",
      freezes: 1,
      freezeWeek: 1100,
      medallions: [3, 7],
    },
    results: { "2026-12-09": { stars: 2, seconds: 61, kind: "daily" } },
  },
  history: [sampleRecord("a"), sampleRecord("b")],
  game: {
    mode: "ai",
    opponent: "ravi",
    playerColor: 1,
    initialFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    moves: ["e4", "e5", "Nf3"],
    hintsUsed: 1,
    takebacks: 2,
    seed: 777,
    startedOn: "2026-12-10",
    clock: null,
    faceToFace: false,
  },
  onboardingDone: true,
});

describe("game in progress and history", () => {
  it("drops a game whose moves do not replay", () => {
    const save = richSave();
    expect(validateSave({ game: { ...save.game, moves: ["e4", "e4"] } }).game).toBeNull();
    expect(validateSave({ game: { ...save.game, initialFen: "nonsense" } }).game).toBeNull();
    expect(validateSave({ game: { ...save.game, opponent: "nobody" } }).game).toBeNull();
    expect(validateSave({ game: { ...save.game, startedOn: "yesterday" } }).game).toBeNull();
    expect(validateSave({ game: "stuff" }).game).toBeNull();
    expect(validateSave({ game: null }).game).toBeNull();
  });

  it("drops a finished game left in the save", () => {
    const save = richSave();
    const mate = ["f3", "e5", "g4", "Qh4#"];
    expect(validateSave({ game: { ...save.game, moves: mate } }).game).toBeNull();
  });

  it("keeps pass-and-play games without an opponent", () => {
    const save = richSave();
    const back = validateSave({ game: { ...save.game, mode: "pass", opponent: null } });
    expect(back.game?.mode).toBe("pass");
    expect(back.game?.opponent).toBeNull();
  });

  it("drops damaged, duplicate and surplus history records", () => {
    let many: HistoryRecord[] = [];
    for (let index = 0; index < 35; index++) many = [...many, sampleRecord(`g${index}`)];
    const damaged = [
      { ...sampleRecord("bad-pgn"), pgn: "1. e4 e4" },
      { ...sampleRecord("bad-date"), date: "never" },
      { ...sampleRecord("dup") },
      { ...sampleRecord("dup") },
      "junk",
    ];
    const back = validateSave({ history: [...damaged, ...many] });
    expect(back.history).toHaveLength(30);
    expect(back.history.map((entry) => entry.id)).toContain("dup");
    expect(back.history.filter((entry) => entry.id === "dup")).toHaveLength(1);
    expect(back.history.some((entry) => entry.id === "bad-pgn")).toBe(false);
    expect(validateSave({ history: {} }).history).toEqual([]);
    expect(addFinishedGame([], sampleRecord("z"))).toHaveLength(1);
  });
});
