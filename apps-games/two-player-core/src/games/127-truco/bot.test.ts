import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { DECK40 } from "../../kits/deck40";
import { otherSeat, type Seat } from "../../match/seats";
import { trucoBot } from "./bot";
import { deal, fresh, id, makeRng, play, say, step } from "./helpers.testkit";
import { core } from "./index";
import type { Rules } from "./sets";
import { argentine, brazilian, envidoOf } from "./strength";
import { handWinner, leader, trickWinner } from "./tricks";
import type { TrucoState, TrucoView } from "./types";

const ALL = Array.from({ length: DECK40 }, (_, card) => card);

const RULES = ["ar", "br"] as const;

/** States in the middle of hands, from bot matches. */
const states = (rules: Rules) =>
  Array.from({ length: 40 }, (_, seed) => play(seed + 1, 2, "p1", rules))
    .flat()
    .filter((state) => state.phase === "play");
const STATES = { ar: states("ar"), br: states("br") };

/**
 * The same state with the other hand's hidden cards swapped for unseen ones, keeping what was said:
 * the same announced count, or not above the first player's after "good".
 */
function swapped(state: TrucoState, seat: Seat, seed: number): TrucoState | null {
  const them = otherSeat(seat);
  const rng = makeRng(seed);
  const held = state.hands[them];
  const seen = new Set([...state.dealt[seat], ...state.table[them], state.vira]);
  const unseen = ALL.filter((card) => !seen.has(card) && !held.includes(card));
  const said = core.view(state, seat).envido?.said[them];
  const good = state.envido?.kind === "won" && said === null;
  for (let tries = 0; tries < 2000; tries++) {
    const hand = rng.shuffle(unseen).slice(0, held.length);
    const dealt = [...state.table[them], ...hand];
    const { count } = envidoOf(dealt);
    if (state.envido?.kind === "won" && !good && count !== said) continue;
    if (good && count > envidoOf(state.dealt[seat]).count) continue;
    // A winner's cards are shown only after the hand, so they may change before that.
    return {
      ...state,
      hands: { ...state.hands, [them]: hand },
      dealt: { ...state.dealt, [them]: dealt },
    };
  }
  return null;
}

describe.each(RULES)("127 truco %s: hidden information", (rules) => {
  it("shows and plays the same whatever the other hand holds", () => {
    let checked = 0;
    for (let i = 0; i < STATES[rules].length && checked < 200; i++) {
      const state = STATES[rules][i] as TrucoState;
      const seat = state.turn as Seat;
      const other = swapped(state, seat, i + 1);
      if (!other) continue;
      checked++;
      expect(core.view(other, seat)).toEqual(core.view(state, seat));
      for (const level of BOT_LEVELS)
        expect(trucoBot.pick(core.view(other, seat), makeRng(i), level)).toEqual(
          trucoBot.pick(core.view(state, seat), makeRng(i), level),
        );
    }
    expect(checked).toBe(200);
  });

  it("names every key of the view", () => {
    expect(Object.keys(core.view(fresh("p1", 1, "friend", rules), "p1")).sort()).toEqual(
      [
        ...["asker", "can", "chain", "deal", "envido", "hand", "last", "mine", "phase", "raise"],
        ...["result", "rules", "scores", "sizes", "starter", "step", "table", "target", "tricks"],
        ...["turn", "value", "vira", "winner", "you"],
      ].sort(),
    );
  });

  it("never sends a card that was not played, nor the count of a beaten hand", () => {
    for (let seed = 1; seed <= 100; seed++)
      for (const state of play(seed, 2, "p1", rules))
        for (const seat of ["p1", "p2"] as const) {
          const them = otherSeat(seat);
          const view = core.view(state, seat);
          const shown = new Set([...view.hand, ...view.table.p1, ...view.table.p2]);
          // Only the envido winner's counting cards, and only when the hand is over.
          if (state.phase !== "play") for (const card of view.envido?.cards ?? []) shown.add(card);
          const json = JSON.parse(JSON.stringify(view)) as TrucoView;
          const named = [
            ...json.hand,
            ...json.table.p1,
            ...json.table.p2,
            ...(json.envido?.cards ?? []),
          ];
          expect(named.every((card) => shown.has(card))).toBe(true);
          if (state.envido?.winner === seat && json.envido?.kind === "won") {
            const mine = envidoOf(state.dealt[seat]).count,
              theirs = envidoOf(state.dealt[them]).count;
            if (state.starter === seat) expect(json.envido.said[them]).toBeNull();
            expect(theirs).toBeLessThanOrEqual(mine);
          }
          expect(Object.keys(json)).not.toContain("dealt");
        }
  });
});

describe.each(RULES)("127 truco %s: bot", (rules) => {
  const power = rules === "ar" ? argentine : brazilian;

  it("only ever chooses a legal move", () => {
    for (const level of BOT_LEVELS) {
      const states = play(level * 31, level, "p2", rules);
      expect(states.at(-1)?.winner).not.toBeNull();
    }
  });

  it("accepts when refusing would lose the match at once", () => {
    // p1 calls truco one point short of the match: refusing gives it, so even weak cards accept.
    const answering = say(
      deal(
        [id("swords", 1), id("clubs", 1), id("swords", 7)],
        [id("cups", 4), id("coins", 4), id("clubs", 5)],
        {
          rules,
          vira: rules === "br" ? id("swords", 11) : null,
          scores: rules === "br" ? { p1: 10, p2: 0 } : { p1: 14, p2: 0 },
          value: rules === "br" ? 3 : 1,
          raiser: rules === "br" ? "p1" : null,
          mode: "bot",
        },
      ),
      "truco",
    );
    for (const level of BOT_LEVELS) {
      // A raise back is an accept too.
      const action = trucoBot.pick(core.view(answering, "p2"), makeRng(3), level);
      expect(action).not.toEqual({ type: "reply", yes: false });
      expect(step(answering, action).phase).toBe("play");
    }
  });

  /** The chance that `hand` wins against random unseen cards, both playing the same simple way. */
  function chance(view: TrucoView, seed: number) {
    const them = otherSeat(view.you);
    const rng = makeRng(seed);
    const of = (card: number) => power(card, view.vira);
    const seen = new Set([...view.hand, ...view.table.p1, ...view.table.p2, view.vira]);
    const unseen = ALL.filter((card) => !seen.has(card));
    const tied = rules === "ar" ? view.starter : null;
    let won = 0;
    for (let sample = 0; sample < 200; sample++) {
      const hands = {
        [view.you]: [...view.hand],
        [them]: rng.shuffle(unseen).slice(0, view.sizes[them]),
      } as Record<Seat, number[]>;
      const table = { p1: view.table.p1.map(of), p2: view.table.p2.map(of) };
      const left = { p1: hands.p1.map(of), p2: hands.p2.map(of) };
      const tricks = [...view.tricks];
      while (handWinner(tricks, tied) === undefined) {
        const index = tricks.length;
        const lead = leader(tricks, view.starter, index);
        for (const seat of [lead, otherSeat(lead)]) {
          if (table[seat].length > index) continue;
          const beat = table[otherSeat(seat)][index];
          const sorted = left[seat].sort((a, b) => a - b);
          const card =
            beat === undefined
              ? sorted[Math.floor((sorted.length - 1) / 2)]
              : (sorted.find((value) => value > beat) ?? sorted[0]);
          table[seat].push(...sorted.splice(sorted.indexOf(card as number), 1));
        }
        tricks.push(trickWinner(table.p1[index] as number, table.p2[index] as number));
      }
      if (handWinner(tricks, tied) === view.you) won++;
    }
    return won / 200;
  }

  it("bluffs sometimes, so a truco call does not give its hand away", () => {
    let calls = 0,
      weak = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const state = fresh(seed % 2 ? "p1" : "p2", seed, "friend", rules);
      const view = core.view(state, state.turn as Seat);
      const action = trucoBot.pick(view, makeRng(seed * 7), 3);
      if (action.type !== "say" || action.word !== "truco") continue;
      calls++;
      if (chance(view, seed) < 0.45) weak++;
    }
    expect(calls).toBeGreaterThan(200);
    expect(weak / calls).toBeGreaterThanOrEqual(0.1);
    expect(weak / calls).toBeLessThanOrEqual(0.45);
  });

  it("answers in time at the hard level", () => {
    const views = STATES[rules].slice(0, 200).map((state) => core.view(state, state.turn as Seat));
    // The best of five rounds, so that a busy machine does not fail it.
    let best = Number.POSITIVE_INFINITY;
    for (let round = 0; round < 5; round++) {
      const started = performance.now();
      for (const [i, view] of views.entries()) trucoBot.pick(view, makeRng(i), 3);
      best = Math.min(best, (performance.now() - started) / views.length);
    }
    expect(best).toBeLessThan(50);
  });
});

describe("127 truco br: hand of eleven", () => {
  const asked = (p1: number[]) =>
    deal(p1, [id("cups", 4), id("coins", 4), id("clubs", 5)], {
      rules: "br",
      vira: id("swords", 11),
      step: "eleven",
      scores: { p1: 11, p2: 5 },
    });

  it("plays a strong hand and leaves a poor one at every level", () => {
    // With the horse of swords turned, the 12s are the top cards.
    const strong = asked([id("clubs", 12), id("cups", 12), id("swords", 3)]);
    const poor = asked([id("swords", 4), id("coins", 5), id("cups", 5)]);
    for (const level of BOT_LEVELS) {
      expect(trucoBot.pick(core.view(strong, "p1"), makeRng(1), level)).toEqual({
        type: "reply",
        yes: true,
      });
      expect(trucoBot.pick(core.view(poor, "p1"), makeRng(1), level)).toEqual({
        type: "reply",
        yes: false,
      });
    }
  });
});
