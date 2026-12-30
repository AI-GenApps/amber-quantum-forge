import { expect, test } from "bun:test";
import { tvFrame } from "@repo/duo-protocol/tv";
import { random } from "../src/http";
import {
  admit,
  clearGame,
  depart,
  disconnect,
  participant,
  projection,
  supported,
} from "../src/saved-state";
import { frame } from "../src/tv-view";
import { fixture, now } from "./saved-fixture";

function room(watchingOwner = false) {
  const f = fixture("crazy-eights");
  const { s, a, cmd } = f;
  clearGame(s);
  const c = participant(random(), 5, a.profile, now + 1, random());
  s.members.push(c);
  const spectator = watchingOwner ? a : c;
  disconnect(s, spectator, now);
  expect(cmd(0, "select", { game: "crazy-eights" })).toBeTrue();
  for (const type of ["ready", "ack"])
    for (const i of watchingOwner ? [1, 2] : [0, 1]) expect(cmd(i, type)).toBeTrue();
  const t = s.table;
  if (!t || !("contest" in t) || t.state.game !== "crazy-eights")
    throw Error("Missing Crazy Eights");
  const state = t.state;
  admit(s, spectator, random(), a.profile, now);
  const move = (type: string) =>
    cmd(
      s.members.findIndex((p) => p.seat === t.turn),
      "move",
      { action: { type }, seq: t.seq, matchId: s.active!.matchId },
    );
  return { ...f, t, state, move };
}
test("every draw and pass through exhaustion hides both hands and stock from spectator and TV", () => {
  const { s, t, state: v, db, move } = room();
  for (let i = 0; i < 80; i++) {
    const { game, seats, turn, winner, attempt, order, last, top, suit } = v;
    const tv = frame(s, db, now);
    const publicView = {
      game,
      seats,
      turn,
      winner,
      attempt,
      order,
      last,
      top,
      suit,
      stock: v.deck.draw.length,
      hand: null,
      drawn: null,
      rows: v.rows.map((p) => ({
        seat: p.seat,
        count: p.cards.length,
        value: turn
          ? null
          : p.cards.reduce(
              (sum, id) => sum + [2, 3, 4, 5, 6, 7, 50, 9, 10, 10, 10, 10, 1][id % 13]!,
              0,
            ),
      })),
    };
    expect((tv.contest ?? tv.last?.contest)?.view).toEqual(publicView);
    expect(tvFrame.safeParse(tv).success).toBeTrue();
    for (const leak of [{ hand: v.rows[0]!.cards }, { drawn: 4 }, { deck: v.deck }]) {
      const contest = { seq: t.seq, view: { ...publicView, ...leak } };
      expect(
        tvFrame.safeParse(tv.last ? { ...tv, last: { ...tv.last, contest } } : { ...tv, contest })
          .success,
      ).toBeFalse();
    }
    for (const m of s.members) {
      const phone = projection(s, m.id);
      expect(phone.table?.view).toEqual({
        ...publicView,
        hand:
          v.rows
            .find((row) => row.seat === m.seat)
            ?.cards.slice()
            .sort((a, b) => a - b) ?? null,
        drawn: turn === m.seat ? v.drawn : null,
      });
      expect(phone.finalTable).toBeUndefined();
      expect(phone.screen).toBeUndefined();
    }
    expect(supported(structuredClone(s))).toBeTrue();
    if (!turn) break;
    expect(move(v.drawn === null && v.deck.draw.length ? "draw" : "pass")).toBeTrue();
  }
  expect(s.phase).toBe("result");
});
test("promoted owner retains a private draw and the right to finish the turn", () => {
  const { s, a, b, state, move } = room(true);
  expect(move("draw")).toBeTrue();
  const cards = [...state.rows[0]!.cards].sort((a, b) => a - b);
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
  expect(state.turn).toBe(1);
  expect(state.last?.seat).toBe(1);
  expect(projection(s, b.id).table?.view).toMatchObject({ hand: cards, drawn: state.drawn });
  expect(supported(s)).toBeTrue();
  expect(move("pass")).toBeTrue();
  expect(state.turn).toBe(5);
});
test("rejects duplicate stock and forged private drawn card on restore", () => {
  const { s, state, move } = room();
  expect(move("draw")).toBeTrue();
  const drawn = state.drawn;
  state.drawn = state.top;
  expect(supported(s)).toBeFalse();
  state.drawn = drawn;
  state.deck = { ...state.deck, draw: [state.top, ...state.deck.draw.slice(1)] };
  expect(supported(s)).toBeFalse();
});
test("an old generation, revision, match or sequence cannot spend the drawn card", () => {
  const { s, t, move, cmd } = room();
  expect(move("draw")).toBeTrue();
  const before = structuredClone(t);
  const action = { type: "pass" };
  const matchId = s.active!.matchId;
  for (const bad of [
    { revision: s.revision + 1 },
    { generation: s.generation + 1 },
    { matchId: random() },
    { seq: 0 },
    { seq: 2 },
  ]) {
    expect(cmd(0, "move", { action, seq: 1, matchId, ...bad })).toBeFalse();
    expect(t).toEqual(before);
  }
  expect(move("pass")).toBeTrue();
});
