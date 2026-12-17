import { createGame, moveFromCoordinate } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import {
  BOT_MOVE_BUDGET_MS,
  type BotMoveDeps,
  type BotMoveRequest,
  botStrength,
  chooseBotMove,
  defaultBotMoveDeps,
} from "./bot-engine";

const OPENING = ["e2e4", "e7e5", "g1f3", "b8c6"];

/** A position after the given UCI moves, as the bot would see it. */
function requestAfter(moves: string[], rating: number, seed = "m1:4"): BotMoveRequest {
  const game = createGame();
  for (const uci of moves) {
    const move = moveFromCoordinate(game.position(), uci);
    if (!move || !game.play(move).ok) throw new Error(`bad test move ${uci}`);
  }
  return { fen: game.fen(), movesUci: moves, rating, seed };
}

const legal = (request: BotMoveRequest, uci: string): boolean =>
  moveFromCoordinate(createGame(request.fen).position(), uci) !== null;

describe("chess bot move chooser", () => {
  it("plays a legal move at every rating", () => {
    for (const rating of [600, 1000, 1300, 1600, 1900, 2200]) {
      const request = requestAfter(OPENING, rating, `m-${rating}:4`);
      const result = chooseBotMove(request);
      expect(legal(request, result.uci), `${rating}: ${result.uci}`).toBe(true);
    }
  });

  it("stays within the 250 ms budget on the strongest setting", () => {
    // A crowded middlegame is the slowest case for the engine.
    const middlegame = [
      "e2e4",
      "c7c5",
      "g1f3",
      "d7d6",
      "d2d4",
      "c5d4",
      "f3d4",
      "g8f6",
      "b1c3",
      "a7a6",
      "c1g5",
      "e7e6",
    ];
    const request = requestAfter(middlegame, 2200, "budget:12");
    const slowest = Math.max(
      ...[1, 2, 3].map((n) => chooseBotMove({ ...request, seed: `budget:${n}` }).elapsedMs),
    );
    // The search is cut at the budget; allow scheduling noise on a busy CI machine.
    expect(slowest).toBeLessThan(BOT_MOVE_BUDGET_MS + 150);
  });

  it("is deterministic for one seed", () => {
    const request = requestAfter(OPENING, 1200);
    const a = chooseBotMove(request);
    const b = chooseBotMove(request);
    expect(b.uci).toBe(a.uci);
  });

  it("maps a lower rating to a shallower and sloppier bot", () => {
    expect(botStrength(600).maxDepth).toBeLessThan(botStrength(1500).maxDepth);
    expect(botStrength(1500).maxDepth).toBeLessThan(botStrength(2200).maxDepth);
    expect(botStrength(600).blunderRate).toBeGreaterThan(botStrength(2200).blunderRate);
  });

  it("blunders at about the persona's rate", () => {
    let blunders = 0;
    const trials = 400;
    // Replace the engine with a constant so the source tells us which path ran; the bounded
    // persona is real chess-core and cheap.
    const deps: BotMoveDeps = {
      ...defaultBotMoveDeps,
      engineMove: () => "e2e4",
    };
    for (let n = 0; n < trials; n++) {
      const request = requestAfter([], 600, `rate:${n}`);
      if (chooseBotMove(request, deps).source === "blunder") blunders++;
    }
    const rate = botStrength(600).blunderRate;
    expect(blunders / trials).toBeGreaterThan(rate - 0.1);
    expect(blunders / trials).toBeLessThan(rate + 0.1);
  });

  it("falls back to the bounded chess-core search when the engine throws", () => {
    const request = requestAfter(OPENING, 1900);
    const deps: BotMoveDeps = {
      ...defaultBotMoveDeps,
      engineMove: () => {
        throw new Error("engine unavailable in this runtime");
      },
    };
    const result = chooseBotMove(request, deps);
    expect(result.source).toBe("fallback");
    expect(legal(request, result.uci)).toBe(true);
  });

  it("falls back when the engine returns nothing or an illegal move", () => {
    const request = requestAfter(OPENING, 1900);
    for (const bad of [null, "a1a1", "e2e4"]) {
      const result = chooseBotMove(request, { ...defaultBotMoveDeps, engineMove: () => bad });
      expect(result.source).toBe("fallback");
      expect(legal(request, result.uci)).toBe(true);
    }
  });

  it("passes the budget to the engine", () => {
    let seen = 0;
    const request = { ...requestAfter(OPENING, 1900), budgetMs: 120 };
    chooseBotMove(request, {
      ...defaultBotMoveDeps,
      engineMove: (req, budgetMs) => {
        seen = budgetMs;
        return defaultBotMoveDeps.engineMove(req, budgetMs);
      },
    });
    expect(seen).toBe(120);
  });
});
