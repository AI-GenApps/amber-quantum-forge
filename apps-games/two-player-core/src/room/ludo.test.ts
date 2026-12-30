import { createRng } from "@web-games/kit/rng";
import { expect, test } from "vitest";
import { ludoMoves, newLudo, resolveLudo, rollLudo } from "./ludo";

for (const count of [2, 3, 4])
  test("Classic engine agreement until first home with " + count + " seats", async () => {
    const path = new URL("../../../../packages/api/src/games/ludo/engine.ts", import.meta.url).href;
    const engine = await import(path);
    const c = newLudo([5, 2, 4, 1].slice(0, count));
    const rng = createRng(781 + count);
    let state = engine.createMatchState({
      ruleset: engine.LUDO_RULESET_CLASSIC,
      subjects: c.seats.map(String),
    });
    for (let i = 0; i < 3000 && !c.winner; i++) {
      expect(c.turn).toBe(c.seats[state.currentPlayerIndex]);
      const die = rng.range(1, 6);
      expect(rollLudo(c, die)).toBe(true);
      state = engine.rollDice(state, { rollDie: () => die }).state;
      const moves = ludoMoves(c);
      expect(moves).toEqual(engine.legalMoves(state));
      const piece = moves.length ? moves[rng.range(0, moves.length - 1)] : undefined;
      if (piece !== undefined) state = engine.applyMove(state, piece).state;
      expect(resolveLudo(c, moves.length > 1 ? piece : undefined)).toBe(true);
      for (const [index, row] of c.rows.entries()) {
        for (const token of state.players[index].tokens)
          expect(row.pieces[token.id]).toBe(token.pathPosition);
      }
      expect(c.winner).toBe(c.seats[state.winnerOrder[0]] ?? null);
    }
    expect(c.winner).toBeTruthy();
  });
test("safe stars, stacked captures, sixes and exact home", () => {
  const c = newLudo([1, 2]);
  const [first, other] = c.rows;
  first!.pieces = [2, 57, 57, 57];
  other!.pieces = [34, 35, 35, -1];
  rollLudo(c, 6);
  resolveLudo(c);
  expect(other!.pieces[0]).toBe(34);
  rollLudo(c, 1);
  resolveLudo(c);
  expect(c.last?.captured).toEqual([2, 2]);
  expect(c.turn).toBe(1);
  for (let i = 0; i < 3; i++) {
    rollLudo(c, 6);
    resolveLudo(c);
  }
  expect(first!.pieces[0]).toBe(21);
  expect(c.turn).toBe(2);
  other!.pieces = [56, 57, 57, 57];
  rollLudo(c, 2);
  expect(ludoMoves(c)).toEqual([]);
  resolveLudo(c);
  expect(c.turn).toBe(1);
});
