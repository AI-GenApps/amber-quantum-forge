import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { rummyBot } from "./bot";
import { card, deal, fresh, makeRng, play, step } from "./helpers.testkit";
import { core } from "./index";
import type { RummyState } from "./types";

const pick = (state: RummyState, level: BotLevel) =>
  rummyBot.pick(core.view(state, state.turn!), makeRng(1), level);

describe.each(BOT_LEVELS)("128 rummy bot level %i", (level) => {
  it("takes the discard that makes seven in a run, then closes with it", () => {
    let state = deal("O1 O2 O3 O5 O6 O7 B12", "S1 S2 S3 B1 B2 B3 C12", {
      turns: 2,
      pile: [card("O4")],
    });
    expect(pick(state, level)).toEqual({ type: "take", from: "pile" });
    state = step(state, { type: "take", from: "pile" });
    expect(pick(state, level)).toEqual({ type: "close", card: card("B12") });
  });

  it("closes when the stock card allows it", () => {
    let state = deal("S1 B1 O1 S2 S3 S4 S5", "C1 S6 O2 O6 B12 C12 O11", { turns: 2 });
    state = step(state, { type: "take", from: "stock" });
    expect(pick(state, level)?.type).toBe("close");
  });

  it("asks for the next deal", () => {
    const over = play(3, level).find((state) => state.phase === "summary")!;
    expect(pick(over, level)).toEqual({ type: "next" });
  });

  it("answers with a legal action all through a match", () => {
    for (const state of play(11, level)) {
      if (!state.turn) continue;
      expect(core.isLegal(state, state.turn, pick(state, level)!)).toBe(true);
    }
  });
});

describe("128 rummy bot timing", () => {
  it("keeps the hard move under 50 ms on average", () => {
    const states = play(5).filter((state) => state.turn);
    let best = Number.POSITIVE_INFINITY;
    // The best of five rounds, so a busy machine does not fail it.
    for (let round = 0; round < 5; round++) {
      const from = performance.now();
      for (const state of states) pick(state, 3);
      best = Math.min(best, (performance.now() - from) / states.length);
    }
    expect(best).toBeLessThan(50);
    expect(pick(fresh(), 3)).toBeTruthy();
  });
});
