import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { otherSeat, type Seat } from "../../match/seats";
import { tintBot } from "./bot";
import { BLOOM, fresh, id, makeRng, NIGHT, play, SUN, table, WAVE } from "./helpers.testkit";
import { core } from "./index";
import type { TintState } from "./types";

const LEVELS: readonly BotLevel[] = [1, 2, 3];
const VIEW_KEYS = [
  "you",
  "turn",
  "phase",
  "deal",
  "starter",
  "hand",
  "rival",
  "sizes",
  "pile",
  "played",
  "color",
  "drawn",
  "scores",
  "last",
  "result",
  "winner",
];

let positions: TintState[] | undefined;
/** 200 positions from the middle of real deals. */
function middle() {
  if (positions) return positions;
  positions = [];
  for (let seed = 1; positions.length < 200; seed++)
    positions.push(
      ...play(seed).filter((state, i) => state.phase === "play" && i % 5 === 2 && !state.winner),
    );
  positions.length = 200;
  return positions;
}

describe("123 tint twist: hidden information", () => {
  it("looks and plays the same whatever the other hand and the pile order are", () => {
    let swapped = 0;
    for (const [i, state] of middle().entries()) {
      const seat = state.turn as Seat,
        rival = otherSeat(seat);
      const hidden = makeRng(i).shuffle([...state.hands[rival], ...state.pile]);
      const size = state.hands[rival].length;
      const twin: TintState = {
        ...state,
        hands: { ...state.hands, [rival]: hidden.slice(0, size) },
        pile: hidden.slice(size),
      };
      if (state.hands[rival].some((card) => !twin.hands[rival].includes(card))) swapped++;
      expect(core.view(twin, seat)).toEqual(core.view(state, seat));
      for (const level of LEVELS)
        expect(tintBot.pick(core.view(twin, seat), makeRng(i), level)).toEqual(
          tintBot.pick(core.view(state, seat), makeRng(i), level),
        );
    }
    expect(swapped).toBeGreaterThan(150);
  }, 60_000);

  it("names only the listed fields and shows the other hand only when a deal is over", () => {
    for (const state of play(3)) {
      for (const seat of ["p1", "p2"] as const) {
        const view = core.view(state, seat);
        expect(Object.keys(view)).toEqual(VIEW_KEYS);
        if (state.phase === "play") expect(view.rival).toBeNull();
        else expect(view.rival).toEqual(state.hands[otherSeat(seat)]);
        if (view.last && view.last.kind !== "lay") expect(view.last.card).toBeNull();
        if (state.turn !== seat) expect(view.drawn).toBeNull();
      }
    }
  });
});

describe("123 tint twist: bot", () => {
  it("answers every position with a legal action at every level", () => {
    const rng = makeRng(2);
    for (const state of middle().slice(0, 80))
      for (const level of LEVELS) {
        const seat = state.turn as Seat;
        const action = tintBot.pick(core.view(state, seat), rng, level);
        expect(core.isLegal(state, seat, action)).toBe(true);
      }
  });

  it("draws, passes, lays the drawn card and moves on to the next deal", () => {
    const nothing = table({ hands: { p1: [id(WAVE, 2)], p2: [id(BLOOM, 3)] } });
    for (const level of LEVELS) {
      expect(tintBot.pick(core.view(nothing, "p1"), makeRng(1), level)).toEqual({ type: "draw" });
      expect(tintBot.pick(core.view({ ...nothing, pile: [] }, "p1"), makeRng(1), level)).toEqual({
        type: "pass",
      });
      const done = { ...nothing, phase: "summary" as const };
      expect(tintBot.pick(core.view(done, "p1"), makeRng(1), level)).toEqual({ type: "next" });
    }
    const drew = table({
      hands: { p1: [id(WAVE, 2), id(SUN, 5)], p2: [id(BLOOM, 3), id(BLOOM, 4)] },
      drawn: id(SUN, 5),
    });
    for (const level of [1, 2] as const)
      expect(tintBot.pick(core.view(drew, "p1"), makeRng(1), level)).toEqual({
        type: "lay",
        card: id(SUN, 5),
      });
  });

  it("at medium, keeps its Any card while another card fits and picks its main colour", () => {
    const hand = [id(0, "any"), id(SUN, 2), id(NIGHT, 4), id(NIGHT, 5)];
    const state = table({ hands: { p1: hand, p2: [1, 3, 5, 7, 9] } });
    expect(tintBot.pick(core.view(state, "p1"), makeRng(1), 2)).toEqual({
      type: "lay",
      card: id(SUN, 2),
    });
    const only = table({ hands: { p1: hand.filter((c) => c !== id(SUN, 2)), p2: [1, 3, 5, 7] } });
    expect(tintBot.pick(core.view(only, "p1"), makeRng(1), 2)).toEqual({
      type: "lay",
      card: id(0, "any"),
      color: NIGHT,
    });
  });

  it("at hard, goes out rather than holding on", () => {
    const state = table({
      hands: { p1: [id(SUN, 6)], p2: [id(NIGHT, 8), id(NIGHT, 7)] },
    });
    expect(tintBot.pick(core.view(state, "p1"), makeRng(1), 3)).toEqual({
      type: "lay",
      card: id(SUN, 6),
    });
  });

  it("decides a hard move in under 50 ms on average", () => {
    const states = middle()
      .filter((s) => (core.legalActions?.(s, s.turn as Seat)?.length ?? 0) > 2)
      .slice(0, 50);
    expect(states).toHaveLength(50);
    const rng = makeRng(9);
    const start = performance.now();
    for (const state of states) tintBot.pick(core.view(state, state.turn as Seat), rng, 3);
    expect((performance.now() - start) / 50).toBeLessThan(50);
  });

  it("plays both seats in a bot match", () => {
    expect(fresh("p2", 1, "bot").turn).toBe("p2");
  });
});
