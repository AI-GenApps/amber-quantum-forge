import { expect, spyOn, test } from "bun:test";
import { move, truco as schema } from "@repo/duo-protocol/table";
import { createRng } from "@web-games/kit";
import { core, envidoOf, type TrucoState } from "@web-games/two-player-core/games/127-truco";
import { random as id } from "../src/http";
import { publicScore } from "../src/lineup";
import { validRound } from "../src/saved-round";
import { clearGame } from "../src/saved-state";
import { advance, project, type Round, start } from "../src/table";
import { setup } from "./saved-runtime";

const game = (t: Round) => (t as unknown as { state: TrucoState }).state;

function act(t: Round, action: unknown, seat = t.turn!, seq = t.seq) {
  const message = { type: "move", generation: 1, revision: 1, action, seq };
  return advance(t, seat, move.parse(message));
}

function seeded(seed: number) {
  const deals = createRng(seed);
  return spyOn(crypto, "getRandomValues").mockImplementation((words) => {
    (words as Uint32Array)[0] = deals.int(2 ** 32);
    return words;
  });
}

const deal = (rules: "ar" | "br", seats: number[], gen: number) =>
  start("truco", seats, gen, true, [], "en", rules);

for (const [rules, gen] of [
  ["ar", 1],
  ["ar", 2],
  ["br", 1],
  ["br", 2],
] as const)
  test(`whole ${rules} matches keep each hand on its own phone, starting order ${gen}`, () => {
    const random = seeded(11 + gen);
    const rng = createRng(gen);
    let summaries = 0;
    let envidos = 0;
    let elevens = 0;
    for (let match = 0; match < 40; match++) {
      const t = deal(rules, [1, 4], gen);
      expect(t.turn).toBe(gen === 1 ? 1 : 4);
      while (t.turn !== null) {
        const state = game(t);
        for (const seat of t.seats) {
          const own = seat === t.seats[0] ? "p1" : "p2";
          const them = own === "p1" ? "p2" : "p1";
          const view = schema.parse(project(t, seat).view);
          expect(view.hand).toEqual(state.hands[own]);
          expect(view.sizes[them]).toBe(state.hands[them].length);
          // Nothing of the other hand is sent: only cards on the table, and counting cards at the end.
          const shown = state.phase === "play" ? [] : (view.envido?.cards ?? []);
          const named = [...view.table[them], ...(view.envido?.cards ?? [])];
          for (const card of named)
            expect([...state.table[them], ...state.table[own], ...shown]).toContain(card);
          if (view.envido?.kind === "won" && view.envido.said[them] === null)
            expect(envidoOf(state.dealt[them]).count).toBeLessThanOrEqual(
              envidoOf(state.dealt[own]).count,
            );
          if (view.envido) envidos++;
          if (view.step === "eleven") elevens++;
          expect(view.vira).toBe(state.vira);
          expect(view.vira === null).toBe(rules === "ar");
          expect(JSON.stringify(view)).not.toContain("dealt");
          if (state.turn !== own) expect(view.can).toEqual([]);
        }
        expect(validRound(t, t.seats, false)).toBeTrue();
        if (state.phase === "summary") summaries++;
        const own = t.turn === t.seats[0] ? "p1" : "p2";
        const moves = core.legalActions?.(state, own) ?? [];
        expect(act(t, moves[rng.int(moves.length)])).toBeTrue();
      }
      expect(validRound(t, t.seats, true)).toBeTrue();
      const { scores, winner } = game(t);
      expect(game(t).rules).toBe(rules);
      expect(publicScore(t)).toEqual([scores.p1, scores.p2]);
      expect(t.winner).toBe(t.seats[winner === "p1" ? 0 : 1]!);
      for (const seat of t.seats) schema.parse(project(t, seat).view);
    }
    expect(summaries).toBeGreaterThan(40);
    if (rules === "ar") expect(envidos).toBeGreaterThan(40);
    else {
      expect(envidos).toBe(0);
      expect(elevens).toBeGreaterThan(0);
    }
    random.mockRestore();
  });

test("refuses moves out of turn, out of hand, stale or not allowed, and changes nothing", () => {
  const t = start("truco", [1, 2], 1);
  const state = game(t);
  const before = JSON.stringify(t);
  expect(act(t, { type: "leave" }, 2)).toBeFalse();
  expect(act(t, { type: "throw", card: state.hands.p2[0]! })).toBeFalse();
  expect(act(t, { type: "leave" }, 1, 1)).toBeFalse();
  expect(act(t, { type: "reply", yes: true })).toBeFalse();
  expect(act(t, { type: "next" })).toBeFalse();
  expect(JSON.stringify(t)).toBe(before);
  expect(act(t, { type: "say", word: "truco" })).toBeTrue();
  // Nobody raises twice in a row.
  expect(act(t, { type: "say", word: "truco" }, 1)).toBeFalse();
  expect(act(t, { type: "leave" }, 2)).toBeFalse();
});

test("checks the turned card and the hand of eleven of a saved Brazilian table", () => {
  const t = deal("br", [1, 2], 1);
  expect(validRound(t, t.seats, false)).toBeTrue();
  const vira = game(t).vira!;
  for (const damage of [
    (s: TrucoState) => {
      s.vira = null;
    },
    (s: TrucoState) => {
      s.vira = s.dealt.p1[0]!;
    },
    (s: TrucoState) => {
      s.vira = 40;
    },
    (s: TrucoState) => {
      s.value = 2;
    },
    (s: TrucoState) => {
      s.scores = { p1: 13, p2: 0 };
    },
  ]) {
    const copy = structuredClone(t);
    damage(game(copy));
    expect(validRound(copy, copy.seats, false)).toBeFalse();
  }
  game(t).vira = vira;
  game(t).scores = { p1: 11, p2: 4 };
  game(t).step = "eleven";
  expect(validRound(t, t.seats, false)).toBeTrue();
  expect(act(t, { type: "say", word: "truco" })).toBeFalse();
  expect(act(t, { type: "throw", card: game(t).hands.p1[0]! })).toBeFalse();
  expect(act(t, { type: "reply", yes: true })).toBeTrue();
  expect(game(t)).toMatchObject({ step: "play", value: 3 });
  const other = start("truco", [1, 2], 1);
  game(other).step = "eleven";
  expect(validRound(other, other.seats, false)).toBeFalse();
});

test("refuses a damaged saved table and continues a good one", () => {
  const t = start("truco", [1, 2], 1);
  expect(act(t, { type: "say", word: "truco" })).toBeTrue();
  const saved = JSON.parse(JSON.stringify(t)) as Round;
  expect(validRound(saved, saved.seats, false)).toBeTrue();
  const other = game(saved).hands.p2;
  for (const damage of [
    (r: Round) => {
      game(r).dealt.p1[0] = other[0]!;
    },
    (r: Round) => {
      game(r).hands.p1.pop();
    },
    (r: Round) => {
      r.turn = r.turn === 1 ? 2 : 1;
    },
    (r: Round) => {
      game(r).value = 5;
    },
    (r: Round) => {
      game(r).raise = null;
    },
    (r: Round) => {
      (game(r) as { scores: { p1: number } }).scores.p1 = 16;
    },
    (r: Round) => {
      game(r).vira = 3;
    },
  ]) {
    const copy = structuredClone(saved);
    damage(copy);
    expect(validRound(copy, copy.seats, false)).toBeFalse();
  }
  expect(act(saved, { type: "reply", yes: true })).toBeTrue();
});

test("the host's rules are kept by the room and read when a match starts", async () => {
  const x = setup();
  x.gate.resolve();
  const { state, host, guest, send, s } = x;
  clearGame(s);
  const act = (ws: WebSocket, type: string, extra = {}) =>
    send(ws, { type, revision: state().revision, generation: state().generation, ...extra });
  const edit = (ws: WebSocket, truco: string) =>
    send(ws, {
      type: "editRoom",
      patch: { truco },
      requestId: id(),
      authorityEpoch: state().authorityEpoch,
    });
  const rules = () => (state().table as unknown as { state: TrucoState }).state.rules;
  const play = async () => {
    for (const ws of [host, guest]) await act(ws, "ready");
    await act(host, "start");
    for (const ws of [host, guest]) await act(ws, "ack");
  };

  await act(host, "select", { game: "truco", truco: "br" });
  expect(state().style?.truco).toBe("br");
  await act(guest, "ready");
  await edit(guest, "ar");
  expect(state().style?.truco).toBe("br");
  await edit(host, "ar");
  expect(state().style?.truco).toBe("ar");
  // A change does not clear Ready.
  expect(state().members.filter((m) => m.ready)).toHaveLength(1);
  await play();
  expect(rules()).toBe("ar");
  // A change while a match runs counts from the next one.
  await edit(host, "br");
  expect(rules()).toBe("ar");
  await act(host, "abandon", { matchId: state().active!.matchId });
  // The room remembers the choice, whatever the next selection suggests.
  await act(host, "select", { game: "truco", truco: "ar" });
  await play();
  expect(rules()).toBe("br");
});
