import { expect, spyOn, test } from "bun:test";
import { dominoes, move } from "@repo/duo-protocol/table";
import { createRng } from "@web-games/kit";
import { core, type DominoesState } from "@web-games/two-player-core/games/122-dominoes";
import { publicScore } from "../src/lineup";
import { validRound } from "../src/saved-round";
import { advance, project, type Round, start } from "../src/table";

const rng = createRng(7);
const game = (t: Round) => (t as unknown as { state: DominoesState }).state;

function act(t: Round, action: unknown, seat = t.turn!, seq = t.seq) {
  const message = { type: "move", generation: 1, revision: 1, action, seq };
  return advance(t, seat, move.parse(message));
}

for (const gen of [1, 2])
  test(`a whole match keeps each hand on its own phone, starting order ${gen}`, () => {
    // A real shuffle can end the match on its first deal, before any summary is shown.
    const deals = createRng(11);
    const random = spyOn(crypto, "getRandomValues").mockImplementation((words) => {
      (words as Uint32Array)[0] = deals.int(2 ** 32);
      return words;
    });
    const t = start("dominoes", [1, 4], gen);
    expect(t.turn).toBe(gen === 1 ? 1 : 4);
    let summaries = 0;
    while (t.turn !== null) {
      for (const seat of t.seats) {
        const own = seat === t.seats[0] ? "p1" : "p2";
        const view = dominoes.parse(project(t, seat).view);
        const state = game(t);
        expect(view.hand).toEqual(state.hands[own]);
        expect(view.stock).toBe(state.stock.length);
        if (state.phase === "play") {
          expect(view.rival).toBeNull();
          if (view.last?.kind !== "lay") expect(view.last?.tile ?? null).toBeNull();
        }
      }
      expect(validRound(t, t.seats, false)).toBeTrue();
      if (game(t).phase === "summary") summaries++;
      const own = t.turn === t.seats[0] ? "p1" : "p2";
      const moves = core.legalActions?.(game(t), own) ?? [];
      expect(act(t, moves[rng.int(moves.length)])).toBeTrue();
    }
    expect(summaries).toBeGreaterThan(0);
    expect(validRound(t, t.seats, true)).toBeTrue();
    const { scores, winner } = game(t);
    expect(publicScore(t)).toEqual([scores.p1, scores.p2]);
    expect(t.winner).toBe(winner === "draw" ? null : t.seats[winner === "p1" ? 0 : 1]!);
    random.mockRestore();
  });

test("refuses moves out of turn, out of hand, stale or not allowed, and changes nothing", () => {
  const t = start("dominoes", [1, 2], 1);
  const state = game(t);
  const tile = state.hands.p1[0]!;
  const before = JSON.stringify(t);
  expect(act(t, { type: "lay", tile, end: "right" }, 2)).toBeFalse();
  expect(act(t, { type: "lay", tile: state.hands.p2[0]!, end: "right" })).toBeFalse();
  expect(act(t, { type: "lay", tile, end: "right" }, 1, 1)).toBeFalse();
  expect(act(t, { type: "lay", tile, end: "left" })).toBeFalse();
  expect(act(t, { type: "draw" })).toBeFalse();
  expect(act(t, { type: "pass" })).toBeFalse();
  expect(act(t, { type: "next" })).toBeFalse();
  expect(JSON.stringify(t)).toBe(before);
});

test("refuses a damaged saved table and continues a good one", () => {
  const t = start("dominoes", [1, 2], 1);
  expect(act(t, { type: "lay", tile: game(t).hands.p1[0]!, end: "right" })).toBeTrue();
  const saved = JSON.parse(JSON.stringify(t)) as Round;
  expect(validRound(saved, saved.seats, false)).toBeTrue();
  const own = game(saved).hands.p2;
  expect(core.legalActions?.(game(saved), "p2")?.length).toBeGreaterThan(0);
  for (const damage of [
    (r: Round) => {
      game(r).stock[0] = own[0]!;
    },
    (r: Round) => {
      game(r).stock.pop();
    },
    (r: Round) => {
      r.turn = 1;
    },
    (r: Round) => {
      game(r).opening = 3;
    },
    (r: Round) => {
      game(r).deal = 10;
    },
  ]) {
    const copy = structuredClone(saved);
    damage(copy);
    expect(validRound(copy, copy.seats, false)).toBeFalse();
  }
});
