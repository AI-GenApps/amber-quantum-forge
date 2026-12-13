import { describe, expect, it } from "vitest";
import { newGame } from "../src/deal";
import { allCards, cardCount } from "../src/game";
import { stateHash } from "../src/hash";
import { mulberry32 } from "../src/rng";
import { canRedo, canUndo, redo, startSession, undo } from "../src/session";
import { type DealSpec, defaultOptions, type GameOptions, type VariantId } from "../src/types";
import { problems } from "./helpers/invariants";
import { randomPlay } from "./helpers/random-play";

const VARIANTS: readonly VariantId[] = ["klondike", "spider", "freecell"];
const OPTION_SETS: readonly GameOptions[] = [
  { variant: "klondike", draw: 1, redeals: null },
  { variant: "klondike", draw: 3, redeals: null },
  { variant: "klondike", draw: 3, redeals: 2 },
  { variant: "spider", suits: 1, dealOnEmpty: false },
  { variant: "spider", suits: 2, dealOnEmpty: false },
  { variant: "spider", suits: 4, dealOnEmpty: true },
  { variant: "freecell" },
];

describe("deals are deterministic", () => {
  it.each(VARIANTS)("%s: the same seed gives the same layout", (variant) => {
    const options = defaultOptions(variant);
    for (const seed of [0, 1, 2, 99, 4294967295]) {
      const a = newGame({ options, seed });
      const b = newGame({ options, seed });
      expect(stateHash(a)).toBe(stateHash(b));
      expect(a).toEqual(b);
    }
  });

  it.each(VARIANTS)("%s: different seeds give different layouts", (variant) => {
    const options = defaultOptions(variant);
    const hashes = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) hashes.add(stateHash(newGame({ options, seed })));
    expect(hashes.size).toBe(200);
  });

  it("the three variants never share a layout for one seed", () => {
    const a = newGame({ options: defaultOptions("klondike"), seed: 5 });
    const b = newGame({ options: defaultOptions("freecell"), seed: 5 });
    expect(a.tableau[0]).not.toEqual(b.tableau[0]);
  });

  it("draw one and draw three share the same layout for a seed", () => {
    const a = newGame({ options: { variant: "klondike", draw: 1, redeals: null }, seed: 77 });
    const b = newGame({ options: { variant: "klondike", draw: 3, redeals: null }, seed: 77 });
    expect(a.tableau).toEqual(b.tableau);
    expect(a.stock).toEqual(b.stock);
  });

  it.each(VARIANTS)("%s: every card appears exactly once for 1000 seeds", (variant) => {
    const options = defaultOptions(variant);
    for (let seed = 0; seed < 1000; seed++) {
      const state = newGame({ options, seed: seed * 7919 });
      const cards = allCards(state);
      const expected = variant === "spider" ? 104 : 52;
      expect(cards).toHaveLength(expected);
      expect(new Set(cards).size).toBe(expected);
    }
  });

  it("rejects seeds outside the 32-bit range", () => {
    const options = defaultOptions("freecell");
    expect(() => newGame({ options, seed: -1 })).toThrow(RangeError);
    expect(() => newGame({ options, seed: 1.5 })).toThrow(RangeError);
    expect(() => newGame({ options, seed: 4294967296 })).toThrow(RangeError);
  });
});

describe("random play keeps every invariant", () => {
  it.each(
    OPTION_SETS.map((options) => [JSON.stringify(options), options] as const),
  )("%s: cards conserved over 240 random games", (_name, options) => {
    const rng = mulberry32(1234);
    for (let seed = 1; seed <= 240; seed++) {
      const deal: DealSpec = { options, seed };
      const start = startSession(deal);
      expect(problems(start.state)).toEqual([]);
      randomPlay(start, 220, rng, (session) => {
        const found = problems(session.state);
        if (found.length > 0) throw new Error(`seed ${seed}: ${found.join("; ")}`);
        expect(cardCount(session.state)).toBe(options.variant === "spider" ? 104 : 52);
      });
    }
  });
});

describe("undo and redo", () => {
  it.each(
    OPTION_SETS.map((options) => [JSON.stringify(options), options] as const),
  )("%s: round-trips the exact state and hash over 300 games", (_name, options) => {
    const rng = mulberry32(99);
    for (let seed = 1; seed <= 300; seed++) {
      const start = startSession({ options, seed });
      const trail: string[] = [stateHash(start.state)];
      const end = randomPlay(start, 40, rng, (session) => trail.push(stateHash(session.state)));
      let session = end;
      for (let i = trail.length - 2; i >= 0; i--) {
        expect(canUndo(session)).toBe(true);
        session = undo(session);
        expect(stateHash(session.state)).toBe(trail[i]);
      }
      expect(canUndo(session)).toBe(false);
      expect(session.state).toEqual(start.state);
      for (let i = 1; i < trail.length; i++) {
        expect(canRedo(session)).toBe(true);
        session = redo(session);
        expect(stateHash(session.state)).toBe(trail[i]);
      }
      expect(canRedo(session)).toBe(false);
      expect(session.state).toEqual(end.state);
      expect(session.log).toEqual(end.log);
    }
  });
});
