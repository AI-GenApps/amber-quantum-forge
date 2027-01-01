import { expect, spyOn, test } from "bun:test";
import { move, tintTwist } from "@repo/duo-protocol/table";
import { createRng } from "@web-games/kit";
import { core, type TintState } from "@web-games/two-player-core/games/123-tint-twist";
import { publicScore } from "../src/lineup";
import { validRound } from "../src/saved-round";
import { advance, project, type Round, start } from "../src/table";

const rng = createRng(7);
const game = (t: Round) => (t as unknown as { state: TintState }).state;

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
    const t = start("tint-twist", [1, 4], gen);
    expect(t.turn).toBe(gen === 1 ? 1 : 4);
    let summaries = 0;
    while (t.turn !== null) {
      for (const seat of t.seats) {
        const own = seat === t.seats[0] ? "p1" : "p2";
        const view = tintTwist.parse(project(t, seat).view);
        const state = game(t);
        expect(view.hand).toEqual(state.hands[own]);
        expect(view.pile).toBe(state.pile.length);
        if (state.phase === "play") {
          expect(view.rival).toBeNull();
          if (view.last?.kind !== "lay") expect(view.last?.card ?? null).toBeNull();
          if (state.turn !== own) expect(view.drawn).toBeNull();
        }
      }
      expect(validRound(t, t.seats, false)).toBeTrue();
      if (game(t).phase === "summary") summaries++;
      const own = t.turn === t.seats[0] ? "p1" : "p2";
      // Lay whenever something fits, so that the match moves along.
      const moves = core.legalActions?.(game(t), own) ?? [];
      const lays = moves.filter((a) => a.type === "lay");
      const from = lays.length ? lays : moves;
      expect(act(t, from[rng.int(from.length)])).toBeTrue();
    }
    expect(summaries).toBeGreaterThan(0);
    expect(validRound(t, t.seats, true)).toBeTrue();
    const { scores, winner } = game(t);
    expect(publicScore(t)).toEqual([scores.p1, scores.p2]);
    expect(t.winner).toBe(winner === "draw" ? null : t.seats[winner === "p1" ? 0 : 1]!);
    random.mockRestore();
  });

test("refuses moves out of turn, out of hand, stale or not allowed, and changes nothing", () => {
  const t = start("tint-twist", [1, 2], 1);
  const state = game(t);
  const mine = core.legalActions?.(state, "p1") ?? [];
  const before = JSON.stringify(t);
  expect(act(t, mine.at(-1), 2)).toBeFalse();
  expect(act(t, { type: "lay", card: state.hands.p2[0]! })).toBeFalse();
  expect(act(t, mine.at(-1), 1, 1)).toBeFalse();
  expect(act(t, { type: "pass" })).toBeFalse();
  expect(act(t, { type: "next" })).toBeFalse();
  const card = state.hands.p1.find((c) => c < 80)!;
  expect(act(t, { type: "lay", card, color: 1 })).toBeFalse();
  expect(JSON.stringify(t)).toBe(before);
});

test("refuses a damaged saved table and continues a good one", () => {
  const t = start("tint-twist", [1, 2], 1);
  expect(act(t, { type: "draw" })).toBeTrue();
  const saved = JSON.parse(JSON.stringify(t)) as Round;
  expect(validRound(saved, saved.seats, false)).toBeTrue();
  const other = game(saved).hands.p2;
  for (const damage of [
    (r: Round) => {
      game(r).pile[0] = other[0]!;
    },
    (r: Round) => {
      game(r).pile.pop();
    },
    (r: Round) => {
      r.turn = r.turn === 1 ? 2 : 1;
    },
    (r: Round) => {
      game(r).color = 4;
    },
    (r: Round) => {
      game(r).drawn = game(r).pile[0]!;
    },
    (r: Round) => {
      game(r).deal = 8;
    },
  ]) {
    const copy = structuredClone(saved);
    damage(copy);
    expect(validRound(copy, copy.seats, false)).toBeFalse();
  }
  expect(act(saved, core.legalActions?.(game(saved), game(saved).turn!)[0])).toBeTrue();
});
