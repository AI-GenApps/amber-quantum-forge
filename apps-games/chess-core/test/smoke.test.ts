import { describe, expect, it } from "vitest";
import {
  chooseMove,
  createGame,
  createPosition,
  exportPgn,
  GAME_ID,
  gameStatus,
  getPersona,
  hintMove,
  importPgn,
  isCheck,
  legalMoves,
  makeMove,
  PERSONAS,
  parseFen,
  parseSan,
  toFen,
  toSan,
  unmakeMove,
  version,
} from "../src/index";

describe("chess core", () => {
  it("exports the game id and a semver version", () => {
    expect(GAME_ID).toBe("chess");
    expect(version).toBe("0.1.0");
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("exposes the public API", () => {
    const api = [
      createPosition,
      parseFen,
      toFen,
      legalMoves,
      makeMove,
      unmakeMove,
      isCheck,
      gameStatus,
      toSan,
      parseSan,
      createGame,
      exportPgn,
      importPgn,
      chooseMove,
      hintMove,
    ];
    for (const fn of api) expect(typeof fn).toBe("function");
    expect(PERSONAS).toHaveLength(5);
  });

  it("plays a short game end to end", () => {
    const game = createGame();
    expect(game.play("e4").ok).toBe(true);
    const reply = chooseMove(game.position(), getPersona("pip"), 1);
    expect(reply).not.toBeNull();
  });
});
