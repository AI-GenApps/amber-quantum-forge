import { describe, expect, it } from "vitest";
import { DECK40 } from "../../kits/deck40";
import type { Seat } from "../../match/seats";
import { envidoCalls, envidoStake } from "./calls";
import { deal, fresh, id, makeRng, reply, say, step, toss } from "./helpers.testkit";
import { core } from "./index";
import { rulesOf, SETS } from "./sets";
import { argentine, brazilian, envidoChance, envidoOf, manilha } from "./strength";
import { handWinner } from "./tricks";
import type { EnvidoCall, Trick, TrucoState } from "./types";

const ALL = Array.from({ length: DECK40 }, (_, card) => card);
const SUITS = ["swords", "clubs", "coins", "cups"] as const;

// p1 holds 7 of coins, 6 of coins and 4 of cups: envido 33. p2 holds 3, 2 and 5: envido 5.
const P1 = [id("coins", 7), id("coins", 6), id("cups", 4)];
const P2 = [id("swords", 3), id("clubs", 2), id("cups", 5)];
const start = (patch: Partial<TrucoState> = {}) => deal(P1, P2, patch);
const moves = (state: TrucoState) => core.legalActions?.(state, state.turn as Seat) ?? [];
const words = (state: TrucoState) =>
  moves(state).flatMap((move) => (move.type === "say" ? [move.word] : []));

describe("strength", () => {
  it("ranks the whole deck in fourteen groups", () => {
    const groups: [number, number[]][] = [
      [14, [id("swords", 1)]],
      [13, [id("clubs", 1)]],
      [12, [id("swords", 7)]],
      [11, [id("coins", 7)]],
      [10, SUITS.map((s) => id(s, 3))],
      [9, SUITS.map((s) => id(s, 2))],
      [8, [id("coins", 1), id("cups", 1)]],
      [7, SUITS.map((s) => id(s, 12))],
      [6, SUITS.map((s) => id(s, 11))],
      [5, SUITS.map((s) => id(s, 10))],
      [4, [id("clubs", 7), id("cups", 7)]],
      [3, SUITS.map((s) => id(s, 6))],
      [2, SUITS.map((s) => id(s, 5))],
      [1, SUITS.map((s) => id(s, 4))],
    ];
    for (const [strength, cards] of groups)
      for (const card of cards) expect(argentine(card), `card ${card}`).toBe(strength);
    expect(groups.flatMap(([, cards]) => cards).sort((a, b) => a - b)).toEqual(ALL);
  });

  it("counts envido", () => {
    const count = (...cards: number[]) => envidoOf(cards).count;
    expect(count(id("cups", 7), id("cups", 6), id("swords", 1))).toBe(33);
    expect(count(id("swords", 12), id("swords", 11), id("cups", 5))).toBe(20);
    expect(count(id("coins", 12), id("cups", 11), id("swords", 10))).toBe(0);
    expect(count(id("cups", 7), id("cups", 5), id("cups", 6))).toBe(33);
    expect(count(id("coins", 4), id("cups", 7), id("swords", 2))).toBe(7);
    expect(envidoOf([id("cups", 7), id("swords", 2), id("cups", 5)]).cards).toEqual([
      id("cups", 7),
      id("cups", 5),
    ]);
    expect(envidoOf([id("coins", 4), id("cups", 7), id("swords", 2)]).cards).toEqual([
      id("cups", 7),
    ]);
  });

  it("knows how often a hand is not beaten", () => {
    const table = [
      [4, 0.139],
      [6, 0.295],
      [19, 0.405],
      [20, 0.442],
      [27, 0.828],
      [31, 0.97],
      [33, 1],
    ] as const;
    // The first player also wins a tie, so this is the share of hands at most as high.
    for (const [count, share] of table) expect(envidoChance(count, true)).toBeCloseTo(share, 3);
    expect(envidoChance(33, false)).toBeCloseTo(0.985, 3);
  });
});

describe("tricks", () => {
  it("decides all 27 results of three tricks", () => {
    const results: Trick[] = ["p1", "p2", "tie"];
    for (const a of results)
      for (const b of results)
        for (const c of results) {
          // A plain second reading of the table: stop at the first trick that settles it.
          let expected: Seat;
          if (a !== "tie" && (b === a || b === "tie")) expected = a;
          else if (a === "tie" && b !== "tie") expected = b;
          else if (c !== "tie") expected = c;
          else expected = a === "tie" ? "p2" : a;
          const played: Trick[] = [];
          let winner: Seat | null | undefined;
          for (const trick of [a, b, c]) {
            played.push(trick);
            winner = handWinner(played, "p2");
            if (winner !== undefined) break;
          }
          expect(winner, `${a} ${b} ${c}`).toBe(expected);
        }
    expect(handWinner(["tie", "tie", "tie"], null)).toBeNull();
    expect(handWinner(["tie"], "p1")).toBeUndefined();
    expect(handWinner(["p1", "p2"], "p1")).toBeUndefined();
  });

  it("plays a hand through, the winner of a trick leading the next", () => {
    let state = toss(start(), P1[0] as number);
    expect(state.turn).toBe("p2");
    state = toss(state, P2[2] as number);
    expect(state.tricks).toEqual(["p1"]);
    expect(state.turn).toBe("p1");
    state = toss(state, P1[2] as number);
    state = toss(state, P2[0] as number);
    expect(state.tricks).toEqual(["p1", "p2"]);
    expect(state.turn).toBe("p2");
    state = toss(state, P2[1] as number);
    state = toss(state, P1[1] as number);
    expect(state).toMatchObject({
      phase: "summary",
      result: { winner: "p2", points: 1 },
      scores: { p1: 0, p2: 1 },
      // p2 is not first in the next hand, which p2 opens.
      turn: "p1",
    });
  });

  it("stops as soon as the hand is decided, and keeps the leader after a tie", () => {
    let state = deal(
      [id("swords", 3), id("swords", 1), id("cups", 4)],
      [id("cups", 3), id("coins", 5), id("cups", 5)],
      { starter: "p1" },
    );
    state = toss(state, id("swords", 3));
    state = toss(state, id("cups", 3));
    expect(state.tricks).toEqual(["tie"]);
    expect(state.turn).toBe("p1");
    state = toss(state, id("swords", 1));
    state = toss(state, id("coins", 5));
    expect(state.phase).toBe("summary");
    expect(state.hands.p1).toEqual([id("cups", 4)]);
  });

  it("gives an all-tied hand to the first player", () => {
    let state = deal(
      [id("swords", 3), id("swords", 2), id("swords", 12)],
      [id("cups", 3), id("cups", 2), id("cups", 12)],
      { starter: "p2" },
    );
    for (const number of [3, 2, 12]) {
      state = toss(state, id("cups", number));
      state = toss(state, id("swords", number));
    }
    expect(state.result).toEqual({ winner: "p2", points: 1 });
  });

  it("alternates the first player, and next deals a new hand", () => {
    let state = step(start(), { type: "leave" });
    expect(state).toMatchObject({ phase: "summary", scores: { p1: 0, p2: 1 }, turn: "p1" });
    state = step(state, { type: "next" });
    expect(state).toMatchObject({ deal: 2, starter: "p2", turn: "p2", phase: "play" });
    expect(state.scores).toEqual({ p1: 0, p2: 1 });
    expect(step(state, { type: "leave" }).turn).toBe("p2");
    const bot = fresh("p1", 1, "bot");
    const left = step(step(bot, { type: "leave" }), { type: "next" });
    expect(step(left, { type: "leave" }).turn).toBe("p1");
  });
});

describe("raising", () => {
  it("goes up one stake at a time, and refusing pays the stake before", () => {
    let state = say(start(), "truco");
    expect(state).toMatchObject({ raise: { by: "p1", to: 2 }, step: "truco", turn: "p2" });
    expect(reply(state, false)).toMatchObject({
      result: { winner: "p1", points: 1 },
      scores: { p1: 1, p2: 0 },
    });
    state = say(state, "truco");
    expect(state).toMatchObject({ value: 2, raise: { by: "p2", to: 3 }, turn: "p1" });
    expect(reply(state, false).result).toEqual({ winner: "p2", points: 2 });
    state = say(state, "truco");
    expect(state).toMatchObject({ value: 3, raise: { by: "p1", to: 4 }, turn: "p2" });
    expect(words(state)).toEqual([]);
    expect(reply(state, false).result).toEqual({ winner: "p1", points: 3 });
    state = reply(state, true);
    expect(state).toMatchObject({ value: 4, raise: null, step: "play", turn: "p1" });
    expect(words(state)).toEqual([]);
    state = step(state, { type: "leave" });
    expect(state.result).toEqual({ winner: "p2", points: 4 });
  });

  it("lets only the one who accepted raise, also in a later trick", () => {
    let state = reply(say(start(), "truco"), true);
    expect(state).toMatchObject({ raiser: "p2", turn: "p1" });
    expect(words(state)).not.toContain("truco");
    state = toss(state, P1[2] as number);
    expect(words(state)).toContain("truco");
    state = toss(state, P2[0] as number);
    expect(state.turn).toBe("p2");
    expect(words(state)).toContain("truco");
    state = toss(state, P2[2] as number);
    expect(words(state)).not.toContain("truco");
  });

  it("returns to the seat about to play, and leaving is only for a free turn", () => {
    let state = toss(start(), P1[2] as number);
    state = say(state, "truco");
    expect(state.turn).toBe("p1");
    expect(moves(state).some((move) => move.type === "leave")).toBe(false);
    state = reply(state, true);
    expect(state.turn).toBe("p2");
    expect(moves(state).some((move) => move.type === "throw")).toBe(true);
  });
});

describe("envido", () => {
  const chains: [EnvidoCall[], number | "falta", number][] = [
    [["envido"], 2, 1],
    [["real"], 3, 1],
    [["falta"], "falta", 1],
    [["envido", "envido"], 4, 2],
    [["envido", "real"], 5, 2],
    [["envido", "falta"], "falta", 2],
    [["real", "falta"], "falta", 3],
    [["envido", "envido", "real"], 7, 4],
    [["envido", "envido", "falta"], "falta", 4],
    [["envido", "real", "falta"], "falta", 5],
    [["envido", "envido", "real", "falta"], "falta", 7],
  ];

  it.each(
    chains,
  )("settles %j, accepted and refused, at three scores", (chain, accepted, refused) => {
    for (const scores of [
      { p1: 0, p2: 0 },
      { p1: 14, p2: 3 },
      { p1: 14, p2: 14 },
    ]) {
      let state = start({ scores });
      for (const call of chain) state = say(state, call);
      const points = accepted === "falta" ? 15 - Math.max(scores.p1, scores.p2) : accepted;
      expect(envidoStake(chain, scores, 15)).toEqual({ yes: points, no: refused });
      const yes = reply(state, true);
      expect(yes.envido).toEqual({ kind: "won", winner: "p1", points });
      expect(yes.scores.p1).toBe(Math.min(15, scores.p1 + points));
      const no = reply(state, false);
      const asker = state.asker as Seat;
      expect(no.envido).toEqual({ kind: "refused", winner: asker, points: refused });
      expect(no.scores[asker]).toBe(Math.min(15, scores[asker] + refused));
    }
  });

  it("offers only the later calls", () => {
    expect(envidoCalls([])).toEqual(["envido", "real", "falta"]);
    expect(envidoCalls(["envido"])).toEqual(["envido", "real", "falta"]);
    expect(envidoCalls(["envido", "envido"])).toEqual(["real", "falta"]);
    expect(envidoCalls(["envido", "real"])).toEqual(["falta"]);
    expect(envidoCalls(["falta"])).toEqual([]);
    expect(words(say(say(start(), "envido"), "envido"))).toEqual(["real", "falta"]);
  });

  it("goes first when truco is called, and the truco waits", () => {
    let state = say(start(), "truco");
    expect(words(state)).toEqual(["envido", "real", "falta", "truco"]);
    state = say(state, "envido");
    expect(state).toMatchObject({ step: "envido", turn: "p1", raise: { by: "p1", to: 2 } });
    state = reply(state, true);
    expect(state).toMatchObject({ step: "truco", turn: "p2", scores: { p1: 2, p2: 0 } });
    expect(words(state)).toEqual(["truco"]);
    expect(reply(state, true)).toMatchObject({ step: "play", turn: "p1", value: 2 });
  });

  it("closes after your own first card, after retruco, after one answer and after trick one", () => {
    const played = say(toss(start(), P1[0] as number), "truco");
    expect(played.turn).toBe("p1");
    expect(words(played)).not.toContain("envido");
    expect(words(toss(start(), P1[0] as number))).toContain("envido");
    const retruco = say(say(start(), "truco"), "truco");
    expect(words(retruco)).not.toContain("envido");
    expect(words(reply(say(start(), "truco"), true))).not.toContain("envido");
    expect(words(reply(say(start(), "envido"), false))).toEqual(["truco"]);
    const later = toss(toss(start(), P1[0] as number), P2[2] as number);
    expect(words(later)).toEqual(["truco"]);
  });

  it("ends the match before the hand when its points reach 15", () => {
    const state = reply(say(start({ scores: { p1: 13, p2: 9 } }), "envido"), true);
    expect(state).toMatchObject({ phase: "over", turn: null, winner: "p1" });
    expect(state.scores).toEqual({ p1: 15, p2: 9 });
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.view(state, "p2").envido?.cards).toEqual([P1[0], P1[1]]);
  });

  it("reads the second count only when it wins, and gives a tie to the first player", () => {
    const won = reply(say(start({ starter: "p2" }), "envido"), true);
    expect(core.view(won, "p1").envido?.said).toEqual({ p1: 33, p2: 5 });
    const good = reply(say(start(), "envido"), true);
    expect(core.view(good, "p2").envido?.said).toEqual({ p1: 33, p2: null });
    const refused = reply(say(start(), "envido"), false);
    expect(core.view(refused, "p2").envido?.said).toEqual({ p1: null, p2: null });
    const tie = deal(
      [id("cups", 7), id("cups", 5), id("swords", 10)],
      [id("coins", 7), id("coins", 5), id("clubs", 10)],
      { starter: "p2" },
    );
    const settled = reply(say(tie, "envido"), true);
    expect(settled.envido?.winner).toBe("p2");
    expect(core.view(settled, "p1").envido?.said).toEqual({ p1: null, p2: 32 });
  });

  it("shows the winning cards only once the hand is over", () => {
    let state = reply(say(start(), "envido"), true);
    expect(core.view(state, "p2").envido?.cards).toEqual([]);
    state = step(state, { type: "leave" });
    expect(core.view(state, "p2").envido?.cards).toEqual([P1[0], P1[1]]);
    let refused = reply(say(start(), "envido"), false);
    refused = step(refused, { type: "leave" });
    expect(core.view(refused, "p2").envido?.cards).toEqual([]);
  });
});

describe("contract", () => {
  it("takes the Brazilian option and no other", () => {
    expect(rulesOf({ rules: "br" })).toBe("br");
    expect(SETS.br).toMatchObject({ target: 12, stakes: [1, 3, 6, 9, 12], envido: false });
  });

  it("falls back to Argentine rules", () => {
    for (const options of [{}, { rules: "xx" }, { rules: 4 }, { rules: "constructor" }]) {
      expect(rulesOf(options)).toBe("ar");
      const state = core.init({
        seed: 1,
        options,
        rng: makeRng(1),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      });
      expect(state.rules).toBe("ar");
    }
    expect(SETS.ar.target).toBe(15);
  });

  it("lists moves in the order of the protocol and agrees with isLegal", () => {
    const state = start();
    expect(moves(state)).toEqual([
      ...P1.map((card) => ({ type: "throw", card })),
      { type: "say", word: "envido" },
      { type: "say", word: "real" },
      { type: "say", word: "falta" },
      { type: "say", word: "truco" },
      { type: "leave" },
    ]);
    expect(core.isLegal(state, "p2", { type: "leave" })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "throw", card: P2[0] as number })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "reply", yes: true })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "next" })).toBe(false);
    expect(moves(say(state, "truco")).at(-1)).toEqual({ type: "reply", yes: false });
  });

  it("ends 200 random matches with every card in one place", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = makeRng(seed);
      let state = fresh(seed % 2 ? "p1" : "p2", seed);
      for (let i = 0; i < 2000 && !state.winner; i++) {
        const legal = moves(state);
        expect(legal.length).toBeGreaterThan(0);
        expect(legal.length).toBeLessThanOrEqual(9);
        for (const move of legal) expect(core.isLegal(state, state.turn as Seat, move)).toBe(true);
        const before = JSON.stringify(state);
        const next = core.apply(state, state.turn as Seat, rng.pick(legal), { rng });
        expect(JSON.stringify(state)).toBe(before);
        state = next;
        const cards = [...state.dealt.p1, ...state.dealt.p2];
        expect(new Set(cards).size).toBe(6);
        for (const seat of ["p1", "p2"] as const)
          expect([...state.hands[seat], ...state.table[seat]].sort((a, b) => a - b)).toEqual(
            [...state.dealt[seat]].sort((a, b) => a - b),
          );
        expect(Math.max(state.scores.p1, state.scores.p2)).toBeLessThanOrEqual(15);
      }
      expect(state.winner).not.toBeNull();
      expect(state.scores[state.winner as Seat]).toBe(15);
    }
  });

  it("deals the same game from the same seed", () => {
    expect(fresh("p1", 9)).toEqual(fresh("p1", 9));
    expect(fresh("p1", 9).dealt).not.toEqual(fresh("p1", 10).dealt);
  });
});

/** The id of a French card: A 2 3 4 5 6 7 J Q K of spades, clubs, diamonds and hearts. */
const french = (suit: "spades" | "clubs" | "diamonds" | "hearts", rank: string) =>
  ["spades", "clubs", "diamonds", "hearts"].indexOf(suit) * 10 + "A234567JQK".indexOf(rank);
const FRENCH = ["spades", "clubs", "diamonds", "hearts"] as const;

// With the 4 of spades turned, the 5s are the top cards.
const VIRA = french("spades", "4");
const B1 = [french("clubs", "5"), french("spades", "3"), french("hearts", "4")];
const B2 = [french("diamonds", "5"), french("clubs", "2"), french("spades", "6")];
const brazil = (patch: Partial<TrucoState> = {}) =>
  deal(B1, B2, { rules: "br", vira: VIRA, ...patch });
const opening = (scores: TrucoState["scores"], firstSeat: Seat) => {
  // The next hand, dealt at these scores, with `firstSeat` first.
  const other = firstSeat === "p1" ? "p2" : "p1";
  const ended = step(brazil({ starter: other, turn: other, mover: other }), { type: "leave" });
  return step({ ...ended, scores }, { type: "next" });
};

describe("brazilian strength", () => {
  it("ranks 3 down to 4, with the jack above the queen, and ties a rank", () => {
    const ranks = ["3", "2", "A", "K", "J", "Q", "7", "6", "5", "4"];
    // No turned card: nothing is set apart.
    for (const suit of FRENCH)
      expect(ranks.map((rank) => brazilian(french(suit, rank), null))).toEqual([
        10, 9, 8, 7, 6, 5, 4, 3, 2, 1,
      ]);
  });

  it("makes the next rank after each turned card the top cards, which never tie", () => {
    const cycle = ["4", "5", "6", "7", "Q", "J", "K", "A", "2", "3"];
    for (const [i, turned] of cycle.entries())
      for (const suit of FRENCH) {
        const vira = french(suit, turned);
        const top = cycle[(i + 1) % cycle.length] as string;
        expect(manilha(vira)).toBe("A234567JQK".indexOf(top));
        expect(
          (["clubs", "hearts", "spades", "diamonds"] as const).map((s) =>
            brazilian(french(s, top), vira),
          ),
        ).toEqual([14, 13, 12, 11]);
        for (const card of ALL) {
          if (card % 10 === manilha(vira)) continue;
          expect(brazilian(card, vira)).toBe(brazilian(card, null));
          expect(brazilian(card, vira)).toBeLessThan(11);
        }
      }
  });
});

describe("brazilian hand", () => {
  it("turns up a seventh card, and has no envido", () => {
    const state = fresh("p1", 3, "friend", "br");
    expect(state).toMatchObject({ rules: "br", step: "play", value: 1 });
    expect(new Set([...state.dealt.p1, ...state.dealt.p2, state.vira]).size).toBe(7);
    expect(words(state)).toEqual(["truco"]);
    expect(core.view(state, "p2")).toMatchObject({ vira: state.vira, mine: null, target: 12 });
    expect(fresh("p1", 3).vira).toBeNull();
  });

  it("raises to 3, 6, 9 and 12, and refusing pays the stake before", () => {
    let state = brazil();
    for (const [to, before] of [
      [3, 1],
      [6, 3],
      [9, 6],
      [12, 9],
    ] as const) {
      state = say(state, "truco");
      expect(state.raise?.to).toBe(to);
      const asker = state.raise?.by as Seat;
      expect(reply(state, false).result).toEqual({ winner: asker, points: before });
    }
    expect(words(state)).toEqual([]);
    state = reply(state, true);
    expect(state.value).toBe(12);
    expect(words(state)).toEqual([]);
    const left = step(state, { type: "leave" });
    expect(left).toMatchObject({ phase: "over", winner: "p2", scores: { p1: 0, p2: 12 } });
  });

  it("lets only the one who accepted raise, also in a later trick", () => {
    let state = reply(say(brazil(), "truco"), true);
    expect(state).toMatchObject({ value: 3, raiser: "p2", turn: "p1" });
    expect(words(state)).toEqual([]);
    state = toss(state, B1[2] as number);
    expect(words(state)).toEqual(["truco"]);
    state = toss(state, B2[0] as number);
    expect(words(state)).toEqual(["truco"]);
  });

  it("gives nobody the points when all three tricks tie", () => {
    const threes = (rank: string[], suit: "spades" | "clubs") => rank.map((r) => french(suit, r));
    let state = brazil({
      hands: { p1: threes(["3", "2", "A"], "spades"), p2: threes(["3", "2", "A"], "clubs") },
      dealt: { p1: threes(["3", "2", "A"], "spades"), p2: threes(["3", "2", "A"], "clubs") },
    });
    for (const rank of ["3", "2", "A"]) {
      state = toss(state, french("spades", rank));
      state = toss(state, french("clubs", rank));
    }
    expect(state).toMatchObject({
      phase: "summary",
      tricks: ["tie", "tie", "tie"],
      result: { winner: null, points: 0 },
      scores: { p1: 0, p2: 0 },
    });
    expect(step(state, { type: "next" })).toMatchObject({ deal: 2, starter: "p2" });
  });

  it.each([
    ["p1", "p1"],
    ["p1", "p2"],
    ["p2", "p1"],
    ["p2", "p2"],
  ] as const)("asks %s, at eleven, before the first card when %s is first", (holder, first) => {
    const other = holder === "p1" ? "p2" : "p1";
    const scores = { [holder]: 11, [other]: 7 } as TrucoState["scores"];
    const state = opening(scores, first);
    expect(state).toMatchObject({ step: "eleven", turn: holder, mover: first, value: 1 });
    expect(moves(state)).toEqual([
      { type: "reply", yes: true },
      { type: "reply", yes: false },
    ]);
    expect(core.view(state, other).can).toEqual([]);
    const refused = reply(state, false);
    expect(refused).toMatchObject({
      phase: "summary",
      scores: { [holder]: 11, [other]: 8 },
      result: { winner: other, points: 1 },
    });
    let played = reply(state, true);
    expect(played).toMatchObject({ step: "play", turn: first, value: 3 });
    // Nobody may call in this hand, on either side.
    while (played.phase === "play") {
      expect(words(played)).toEqual([]);
      played = toss(played, played.hands[played.turn as Seat][0] as number);
    }
    const winner = played.result?.winner;
    if (winner === holder) expect(played).toMatchObject({ phase: "over", winner: holder });
    else if (winner) expect(played.scores[other]).toBe(10);
  });

  it("plays the iron hand at 11 to 11 for the match, with no calls", () => {
    let state = opening({ p1: 11, p2: 11 }, "p2");
    expect(state).toMatchObject({ step: "play", turn: "p2", value: 1 });
    while (state.phase === "play") {
      expect(words(state)).toEqual([]);
      state = toss(state, state.hands[state.turn as Seat][0] as number);
    }
    const winner = state.result?.winner;
    if (winner) expect(state).toMatchObject({ phase: "over", winner });
    const left = step(opening({ p1: 11, p2: 11 }, "p1"), { type: "leave" });
    expect(left).toMatchObject({ phase: "over", winner: "p2" });
  });

  it("does not ask below eleven, nor in the Argentine set", () => {
    expect(opening({ p1: 10, p2: 10 }, "p1")).toMatchObject({ step: "play" });
    const argentinian = { ...step(start(), { type: "leave" }), scores: { p1: 14, p2: 3 } };
    expect(step(argentinian, { type: "next" })).toMatchObject({ step: "play" });
  });

  it("ends 200 random matches with every card in one place", () => {
    let elevens = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const rng = makeRng(seed);
      let state = fresh(seed % 2 ? "p1" : "p2", seed, "friend", "br");
      for (let i = 0; i < 4000 && !state.winner; i++) {
        const legal = moves(state);
        expect(legal.length).toBeGreaterThan(0);
        expect(legal.length).toBeLessThanOrEqual(9);
        for (const move of legal) expect(core.isLegal(state, state.turn as Seat, move)).toBe(true);
        if (state.step === "eleven") elevens++;
        const before = JSON.stringify(state);
        const next = core.apply(state, state.turn as Seat, rng.pick(legal), { rng });
        expect(JSON.stringify(state)).toBe(before);
        state = next;
        const cards = [...state.dealt.p1, ...state.dealt.p2, state.vira];
        expect(new Set(cards).size).toBe(7);
        for (const seat of ["p1", "p2"] as const)
          expect([...state.hands[seat], ...state.table[seat]].sort((a, b) => a - b)).toEqual(
            [...state.dealt[seat]].sort((a, b) => a - b),
          );
        expect(Math.max(state.scores.p1, state.scores.p2)).toBeLessThanOrEqual(12);
      }
      expect(state.scores[state.winner as Seat]).toBe(12);
    }
    expect(elevens).toBeGreaterThan(0);
  });
});
