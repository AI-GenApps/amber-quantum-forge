import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import type { Seat } from "../../match/seats";
import {
  CARD_SIZE,
  CARDS_TO_WIN,
  type Card,
  core,
  correctIndex,
  createSnapCore,
  DROP_TICKS,
  dealCard,
  type Item,
  LOCKOUT_TICKS,
  makeItem,
  meta,
  REVEAL_TICKS,
  relation,
  type Shape,
  type SnapState,
  sameItem,
  type Tint,
  TRAY_SIZE,
  WON_TICKS,
} from "./index";

const { createRng } = await import("@web-games/kit");

const ctx = (seed = 1) => ({ rng: createRng(seed) });
const fresh = (seed = 1): SnapState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const stepN = (state: SnapState, n: number, seed = 99): SnapState => {
  const context = ctx(seed);
  let next = state;
  for (let i = 0; i < n; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** A state with the card open for taps. */
const opened = (seed = 1): SnapState => stepN(fresh(seed), REVEAL_TICKS);

const answerOf = (state: SnapState): number => correctIndex(state.card, state.tray);
const wrongOf = (state: SnapState): number => (answerOf(state) + 1) % TRAY_SIZE;

const tap = (state: SnapState, seat: Seat, index: number, seed = 5): SnapState =>
  core.apply(state, seat, { tap: index }, ctx(seed));

/** `seat` answers correctly, then the flash and the next card's fade play out. */
const winCard = (state: SnapState, seat: Seat): SnapState =>
  stepN(tap(state, seat, answerOf(state)), WON_TICKS + REVEAL_TICKS);

describe("4 shape snap: metadata", () => {
  it("describes the game", () => {
    expect(meta).toEqual({
      id: 4,
      slug: "shape-snap",
      name: "Shape Snap",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("4-shape-snap");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.passDevice).toBeUndefined();
    expect(CARDS_TO_WIN).toBe(5);
    expect(LOCKOUT_TICKS).toBe(60);
    expect(DROP_TICKS).toBe(480);
  });
});

describe("4 shape snap: card generation", () => {
  const checkDeal = (card: Card, tray: readonly Item[]): "match" | "none" => {
    expect(card).toHaveLength(CARD_SIZE);
    expect(card[0].shape).not.toBe(card[1].shape);
    expect(card[0].tint).not.toBe(card[1].tint);
    expect(tray).toHaveLength(TRAY_SIZE);
    for (const [i, a] of tray.entries()) {
      for (const b of tray.slice(i + 1)) expect(sameItem(a, b)).toBe(false);
    }
    const kinds = tray.map((item) => relation(card, item));
    expect(kinds.filter((k) => k === "mixed")).toHaveLength(0);
    const same = kinds.filter((k) => k === "same").length;
    const absent = kinds.filter((k) => k === "absent").length;
    expect(kinds.filter((k) => k === "shares-one")).toHaveLength(TRAY_SIZE - 1);
    expect(same + absent).toBe(1);
    const answer = correctIndex(card, tray);
    expect(kinds[answer]).toBe(same === 1 ? "same" : "absent");
    return same === 1 ? "match" : "none";
  };

  it("deals exactly one correct item on every card, and about 60% matching cards", () => {
    let matches = 0;
    const cards = 1500;
    for (let seed = 1; seed <= cards; seed += 1) {
      const { card, tray } = dealCard(createRng(seed));
      if (checkDeal(card, tray) === "match") matches += 1;
    }
    expect(matches / cards).toBeGreaterThan(0.55);
    expect(matches / cards).toBeLessThan(0.65);
  });

  it("is deterministic and varies tilt and size without changing identity", () => {
    expect(dealCard(createRng(8))).toEqual(dealCard(createRng(8)));
    const looks = new Set<string>();
    for (let seed = 1; seed <= 30; seed += 1) {
      for (const item of dealCard(createRng(seed)).tray) {
        expect(Math.abs(item.tilt)).toBeLessThanOrEqual(12);
        expect(item.scale).toBeGreaterThanOrEqual(0.9);
        expect(item.scale).toBeLessThanOrEqual(1.1);
        looks.add(`${item.tilt}/${item.scale}`);
      }
    }
    expect(looks.size).toBeGreaterThan(20);
  });

  it("uses every shape and every tint across many cards", () => {
    const shapes = new Set<string>();
    const tints = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      for (const item of dealCard(createRng(seed)).tray) {
        shapes.add(item.shape);
        tints.add(item.tint);
      }
    }
    expect(shapes.size).toBe(6);
    expect(tints.size).toBe(5);
  });

  it("correctIndex finds the match, else the absent item, else -1 for an invalid tray", () => {
    const item = (shape: Shape, tint: Tint): Item => makeItem(shape, tint, createRng(1));
    const card: Card = [item("disc", "coral"), item("star", "blue")];
    const decoys = [
      item("disc", "teal"),
      item("star", "butter"),
      item("square", "coral"),
      item("drop", "blue"),
    ];
    expect(correctIndex(card, [...decoys, item("star", "blue")])).toBe(4);
    expect(correctIndex(card, [item("disc", "coral"), ...decoys])).toBe(0);
    expect(correctIndex(card, [...decoys, item("bolt", "violet")])).toBe(4);
    expect(correctIndex(card, [item("triangle", "violet"), ...decoys])).toBe(0);
    // Two matches, two absent items, none of either, or a cross of both card items: all invalid.
    expect(
      correctIndex(card, [item("disc", "coral"), item("star", "blue"), ...decoys.slice(0, 3)]),
    ).toBe(-1);
    expect(
      correctIndex(card, [item("bolt", "violet"), item("drop", "butter"), ...decoys.slice(0, 3)]),
    ).toBe(-1);
    expect(correctIndex(card, [...decoys, item("disc", "blue")])).toBe(-1);
    expect(relation(card, item("disc", "blue"))).toBe("mixed");
    expect(relation(card, item("bolt", "violet"))).toBe("absent");
  });
});

describe("4 shape snap: rules", () => {
  it("starts with a fading card and no points", () => {
    const state = fresh();
    expect(state.phase).toBe("reveal");
    expect(state.dealt).toBe(1);
    expect(state.cards).toEqual({ p1: 0, p2: 0 });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("opens the card after 0.4 s", () => {
    expect(stepN(fresh(), REVEAL_TICKS - 1).phase).toBe("reveal");
    expect(stepN(fresh(), REVEAL_TICKS).phase).toBe("open");
  });

  it("the first correct tap wins the card, flashes the item, then deals the next card", () => {
    const state = opened();
    const answer = answerOf(state);
    const won = tap(state, "p2", answer);
    expect(won.cards).toEqual({ p1: 0, p2: 1 });
    expect(won.phase).toBe("won");
    expect(won.flash).toEqual({ seat: "p2", index: answer });
    const next = stepN(won, WON_TICKS);
    expect(next.phase).toBe("reveal");
    expect(next.dealt).toBe(2);
    expect(next.flash).toBeNull();
    expect(next.cards).toEqual({ p1: 0, p2: 1 });
    expect(stepN(won, WON_TICKS - 1).phase).toBe("won");
  });

  it("a wrong tap locks that seat out for a second, and the rival can still answer", () => {
    const state = tap(opened(), "p1", wrongOf(opened()));
    expect(state.locks.p1).toBe(LOCKOUT_TICKS);
    expect(state.faults).toEqual({ p1: 1, p2: 0 });
    expect(core.isLegal(state, "p1", { tap: answerOf(state) })).toBe(false);
    expect(core.isLegal(state, "p2", { tap: answerOf(state) })).toBe(true);
    expect(stepN(state, LOCKOUT_TICKS - 1).locks.p1).toBe(1);
    const free = stepN(state, LOCKOUT_TICKS);
    expect(free.locks.p1).toBe(0);
    expect(core.isLegal(free, "p1", { tap: answerOf(free) })).toBe(true);
    expect(tap(state, "p2", answerOf(state)).cards).toEqual({ p1: 0, p2: 1 });
  });

  it("a tap while the card is still fading is too early and locks the seat out", () => {
    const state = tap(stepN(fresh(), 5), "p1", answerOf(fresh()));
    expect(state.phase).toBe("reveal");
    expect(state.locks.p1).toBe(LOCKOUT_TICKS);
    expect(state.cards.p1).toBe(0);
    // The lockout keeps counting through the fade into the open phase.
    expect(stepN(state, 20).locks.p1).toBe(LOCKOUT_TICKS - 20);
  });

  it("if both seats are locked out the card just goes on", () => {
    let state = opened();
    state = tap(tap(state, "p1", wrongOf(state)), "p2", wrongOf(state));
    expect(core.isLegal(state, "p1", { tap: 0 })).toBe(false);
    expect(core.isLegal(state, "p2", { tap: 0 })).toBe(false);
    state = stepN(state, LOCKOUT_TICKS);
    expect(state.phase).toBe("open");
    expect(state.cards).toEqual({ p1: 0, p2: 0 });
    expect(state.dealt).toBe(1);
  });

  it("a card nobody answers in 8 s is dropped and nobody scores", () => {
    const state = stepN(fresh(), DROP_TICKS - 1);
    expect(state.dealt).toBe(1);
    const dropped = stepN(state, 1);
    expect(dropped.dealt).toBe(2);
    expect(dropped.phase).toBe("reveal");
    expect(dropped.cards).toEqual({ p1: 0, p2: 0 });
    expect(dropped.faults).toEqual({ p1: 0, p2: 0 });
  });

  it("the first seat to win five cards takes the round", () => {
    let state = opened();
    for (let n = 0; n < CARDS_TO_WIN - 1; n += 1) {
      state = winCard(winCard(state, "p1"), "p2");
    }
    expect(state.cards).toEqual({ p1: 4, p2: 4 });
    expect(core.outcome(state)).toBeNull();
    state = tap(state, "p1", answerOf(state));
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(state.cards.p1).toBe(CARDS_TO_WIN);
    expect(core.actor(state)).toBeNull();
    expect(stepN(state, 500)).toBe(state);
  });

  it("the second seat can win the round too", () => {
    let state = opened();
    for (let n = 0; n < CARDS_TO_WIN; n += 1) state = winCard(state, "p2");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("does not change the state it is given", () => {
    const state = opened();
    const frozen = JSON.stringify(state);
    tap(state, "p1", 0);
    stepN(state, 30);
    expect(JSON.stringify(state)).toBe(frozen);
  });

  it("two taps in the same step: the runner accepts the first and refuses the second", () => {
    const runner = createMatchRunner({
      core: createSnapCore(),
      seed: 6,
      mode: "friend",
      makeRng: createRng,
    });
    runner.begin();
    while (runner.state().match.phase !== "playing") runner.tick();
    for (let i = 0; i < REVEAL_TICKS; i += 1) runner.tick();
    const game = runner.state().game as SnapState;
    const answer = answerOf(game);
    expect(runner.submit("p2", { tap: answer })).toBe(true);
    expect(runner.submit("p1", { tap: answer })).toBe(false);
    expect((runner.state().game as SnapState).cards).toEqual({ p1: 0, p2: 1 });
  });
});

describe("4 shape snap: illegal input", () => {
  it("refuses taps that are not a tray index", () => {
    const state = opened();
    for (const index of [-1, 5, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(core.isLegal(state, "p1", { tap: index })).toBe(false);
    }
    expect(core.isLegal(state, "p1", { tap: "1" as unknown as number })).toBe(false);
    expect(core.isLegal(state, "p1", null as unknown as { tap: number })).toBe(false);
    expect(core.isLegal(state, "p3" as Seat, { tap: 1 })).toBe(false);
    expect(() => core.apply(state, "p1", { tap: 9 }, ctx())).toThrow(/cannot tap 9/);
  });

  it("refuses taps while a card is flashing and after the round is won", () => {
    const state = opened();
    const won = tap(state, "p1", answerOf(state));
    expect(core.isLegal(won, "p2", { tap: 0 })).toBe(false);
    expect(() => core.apply(won, "p2", { tap: 0 }, ctx())).toThrow(RangeError);
    let done = opened();
    for (let n = 0; n < CARDS_TO_WIN; n += 1) done = winCard(done, "p1");
    expect(core.isLegal(done, "p1", { tap: 0 })).toBe(false);
  });

  it("the runner drops taps from a locked-out seat", () => {
    const runner = createMatchRunner({
      core: createSnapCore(),
      seed: 7,
      mode: "friend",
      makeRng: createRng,
    });
    runner.begin();
    while (runner.state().match.phase !== "playing") runner.tick();
    for (let i = 0; i < REVEAL_TICKS; i += 1) runner.tick();
    const answer = answerOf(runner.state().game as SnapState);
    expect(runner.submit("p1", { tap: (answer + 1) % TRAY_SIZE })).toBe(true);
    expect(runner.submit("p1", { tap: answer })).toBe(false);
  });
});

describe("4 shape snap: view and determinism", () => {
  it("gives both seats the same public card, tray and timers", () => {
    const state = tap(opened(), "p1", 0);
    const a = core.view(state, "p1");
    const b = core.view(state, "p2");
    expect(a).toMatchObject({ you: "p1", card: state.card, tray: state.tray, locks: state.locks });
    expect(b).toMatchObject({ you: "p2", card: state.card, tray: state.tray });
    expect(a.tray).toEqual(b.tray);
  });

  it("is deterministic: the same seed and inputs give the same match", () => {
    const run = () => {
      const runner = createMatchRunner({
        core: createSnapCore(),
        seed: 31,
        mode: "bot",
        level: 3,
        makeRng: createRng,
      });
      runner.begin();
      for (let i = 0; i < 60_000 && runner.state().match.phase !== "match-end"; i += 1) {
        const game = runner.state().game;
        if (game && i % 50 === 0 && runner.state().match.phase === "playing") {
          runner.submit("p1", { tap: answerOf(game) });
        }
        runner.tick();
      }
      return { log: runner.log(), match: runner.state().match };
    };
    const a = run();
    expect(a.match.phase).toBe("match-end");
    expect(a).toEqual(run());
  });
});
