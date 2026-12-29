import { expect, test } from "bun:test";
import { grace, legacyRoster, roster } from "@repo/duo-protocol/party";
import { move, poker } from "@repo/duo-protocol/table";
import { barrier } from "../src/barrier";
import {
  allowIce,
  away,
  member,
  prune,
  reconnect,
  rosterFor,
  type State,
} from "../src/party-state";
import { advance, cores } from "../src/table";

function player(s: State, index: number) {
  const m = s.members[index];
  if (!m) throw Error("Missing test player");
  return m;
}
function room(selected: State["selected"] = "chess"): State {
  const s: State = {
    selected,
    members: [1, 2].map((seat) => ({ ...member("private", seat), until: 0 })),
    pending: [],
    limit: 5,
    revision: 1,
    generation: 0,
    deadline: 0,
    phase: "lobby",
    invite: "",
    inviteUntil: 0,
    expires: 7200000,
  };
  for (const m of s.members) barrier(s, m, { type: "ready" });
  if (s.phase === "lobby") barrier(s, player(s, 0), { type: "start" });
  return s;
}
for (const index of [0, 1]) {
  test("seat " + (index + 1) + " can return after eviction or expire after five minutes", () => {
    const s = room();
    for (const m of s.members) barrier(s, m, { type: "ack" });
    away(s, player(s, index), 100);
    const restored = structuredClone(s);
    expect(prune(restored, 100 + grace - 1)).toBeTrue();
    reconnect(restored, player(restored, index));
    expect(restored.members.every((m) => !m.until)).toBeTrue();
    expect(restored.phase).toBe("playing");
    expect(prune(s, 100 + grace)).toBe(index !== 0);
    if (index) {
      const id = player(s, 0).id;
      expect(rosterFor(s, id, true)).toMatchObject({ ended: true, table: { game: "chess" } });
      expect(legacyRoster.safeParse(rosterFor(s, id)).success).toBeTrue();
    }
  });
}
test("a drop during the start barrier keeps the board past its deadline", () => {
  const s = room();
  expect(s.phase).toBe("starting");
  const before = structuredClone(s.table);
  away(s, player(s, 1), 0);
  expect(prune(s, 11000)).toBeTrue();
  expect(s.table).toEqual(before);
  expect(s.phase).toBe("playing");
});
test("a move in flight at disconnect uses the same revision and reaches the returning guest", () => {
  const s = room();
  for (const m of s.members) barrier(s, m, { type: "ack" });
  if (!s.table) throw Error("Missing chess table");
  const action = cores.chess.legalActions?.(s.table.state, "p1")[0];
  const c = move.parse({
    type: "move",
    action,
    seq: 0,
    generation: s.generation,
    revision: s.revision,
  });
  away(s, player(s, 1), 0);
  expect(s.revision).toBe(c.revision);
  expect(advance(s.table, 1, c)).toBeTrue();
  expect(advance(s.table, 1, c)).toBeFalse();
  reconnect(s, player(s, 1));
  expect(rosterFor(s, player(s, 1).id).table?.seq).toBe(1);
});
test("offline poker seats stay private for old and new clients", () => {
  const s = room("poker");
  away(s, player(s, 1), 0);
  for (const m of s.members)
    for (const modern of [false, true]) {
      const r = (modern ? roster : legacyRoster).parse(rosterFor(s, m.id, modern));
      for (const p of poker.parse(r.table?.view).players)
        expect(p.cards.length).toBe(p.seat === m.seat ? 2 : 0);
    }
});
test("TURN limits bursts but permits reconnects throughout the room", () => {
  const m = member("private", 1);
  for (let i = 0; i < 60; i++) {
    for (let j = 0; j < 8; j++) expect(allowIce(m, i * 60000 + j)).toBeTrue();
    expect(allowIce(m, i * 60000 + 100)).toBeFalse();
  }
});
test("a Snakes drop interrupts the countdown, then the host can restart the same generation", () => {
  const s = room("snakes-ladders");
  const [host, guest] = s.members;
  if (!host || !guest) throw Error("Missing players");
  away(s, guest, 100);
  expect(s.phase).toBe("paused");
  expect(prune(s, 200000)).toBeTrue();
  reconnect(s, guest);
  barrier(s, host, { type: "ready" });
  expect(s.phase).toBe("starting");
  for (const m of s.members) barrier(s, m, { type: "ack" });
  expect(s).toMatchObject({ phase: "playing", generation: 1 });
});
test("manual pause attribution is only added to opted-in rosters", () => {
  const s = room("snakes-ladders");
  const guest = s.members[1];
  if (!guest) throw Error("Missing guest");
  s.phase = "paused";
  s.pausedBy = 1;
  expect(legacyRoster.parse(rosterFor(s, guest.id))).not.toHaveProperty("pausedBy");
  expect(roster.parse(rosterFor(s, guest.id, true)).pausedBy).toBe(1);
  barrier(s, guest, { type: "ready" });
  expect(s).toMatchObject({ phase: "starting" });
  expect(s.pausedBy).toBeUndefined();
});
test("a guest can play after the host drops and the host sees the new board", () => {
  const s = room();
  const [host, guest] = s.members;
  if (!host || !guest || !s.table) throw Error("Missing players or board");
  for (const m of s.members) barrier(s, m, { type: "ack" });
  for (const who of ["p1", "p2"] as const) {
    if (who === "p2") away(s, host, 100);
    const action = cores.chess.legalActions?.(s.table.state, who)[0];
    const cmd = move.parse({
      type: "move",
      action,
      seq: s.table.seq,
      generation: s.generation,
      revision: s.revision,
    });
    expect(advance(s.table, who === "p1" ? 1 : 2, cmd)).toBeTrue();
  }
  reconnect(s, host);
  expect(rosterFor(s, host.id).table?.seq).toBe(2);
});

test("loading legacy starting and paused tables preserves play and existing moves", () => {
  const s = room();
  delete s.table;
  expect(prune(s, 1)).toBeTrue();
  for (const m of s.members) barrier(s, m, { type: "ack" });
  if (!s.table) throw Error("Starting table not migrated");
  const t = (s as State).table;
  if (!t) throw Error("No board");
  const action = cores.chess.legalActions?.(t.state, "p1")[0];
  expect(
    advance(
      t,
      1,
      move.parse({ type: "move", seq: 0, generation: s.generation, revision: s.revision, action }),
    ),
  ).toBeTrue();
  s.phase = "paused";
  const copy = structuredClone(s);
  expect(prune(copy, 2)).toBeTrue();
  expect(copy.phase).toBe("playing");
  expect(copy.table).toEqual(t);
});
test("rollback accounting still accepts eight total requests with a numeric counter", () => {
  const m = member("old", 1);
  allowIce(m, 1000);
  allowIce(m, 2000);
  const old = structuredClone(m);
  expect(typeof old.ice).toBe("number");
  for (let i = 3; i <= 9; i++) expect(++old.ice > 8).toBe(i === 9);
});
