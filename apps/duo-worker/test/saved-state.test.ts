import { expect, test } from "bun:test";
import { grace } from "@repo/duo-protocol/party";
import { gameCommand } from "../src/saved-game";
import { authenticate, manage } from "../src/saved-members";
import {
  admit,
  day,
  depart,
  disconnect,
  participant,
  projection,
  pruneSaved,
  schedule,
  supported,
} from "../src/saved-state";
import { cores } from "../src/table";
import { fixture, now } from "./saved-fixture";

for (const seat of [0, 1])
  test(`grace clears only the wait for seat index ${seat}`, () => {
    const { s, begin } = fixture();
    begin();
    const m = s.members[seat];
    if (!m) throw Error("Missing member");
    disconnect(s, m, now);
    expect(s.phase).toBe("paused");
    pruneSaved(s, now + grace - 1, () => true);
    expect(schedule(s, [], 0)).toBe(now + grace);
    pruneSaved(s, now + grace, () => true);
    expect(m.waitUntil).toBeNull();
    expect(m.online).toBeFalse();
    expect(s.members).toHaveLength(2);
    expect(s.phase).toBe("lobby");
    expect(s.active).toBeNull();
    expect(pruneSaved(s, now + 3 * day, () => false)).toBeTrue();
    pruneSaved(s, now + 4 * day, () => false);
    expect(pruneSaved(s, now + 4 * day, () => false)).toBeFalse();
    expect(schedule(s, [], 0)).toBe(now + 90 * day);
    admit(s, m, "reopen", m.profile, now + 89 * day);
    expect(s.expires).toBe(now + 90 * day);
  });
test("Chess retains typed arrays and accepts a legal move on day three while opponent is offline", () => {
  const { s, a, b, cmd, begin } = fixture("chess");
  const matchId = begin();
  disconnect(s, b, now);
  pruneSaved(s, now + 3 * day, () => true);
  Object.assign(s, structuredClone(s));
  expect(supported(s)).toBeTrue();
  const state = s.table?.state;
  expect(ArrayBuffer.isView((state as { position: { board: unknown } }).position.board)).toBeTrue();
  const action = cores.chess.legalActions?.(state, "p1")[0];
  expect(cmd(0, "reset")).toBeFalse();
  expect(cmd(0, "move", { action, seq: 0, matchId: a.id })).toBeFalse();
  expect(cmd(0, "move", { action, seq: 0, matchId }, now + 3 * day)).toBeTrue();
  expect(s.expires).toBe(now + 93 * day);
  expect(projection(s, a.id).table?.seq).toBe(1);
  expect(projection(s, b.id).table?.turn).toBe(b.seat);
  expect(cmd(0, "abandon", { matchId })).toBeTrue();
  expect(s.table).toBeUndefined();
});
test("Poker hides hands, final move scores once and departure clears projections", () => {
  const { s, a, b, begin, cmd, db } = fixture("poker");
  const matchId = begin();
  Object.assign(s, structuredClone(s));
  for (const m of [a, b]) {
    const t = projection(s, m.id).table;
    if (t?.game !== "poker" || !("players" in t.view)) throw Error("Expected poker");
    for (const p of t.view.players) expect(p.cards).toHaveLength(p.seat === m.seat ? 2 : 0);
  }
  const actor = s.members.findIndex((m) => m.seat === s.table?.turn);
  const fold = { action: "fold", seq: 0, matchId };
  expect(cmd(actor, "move", fold)).toBeTrue();
  expect(cmd(actor, "move", fold)).toBeFalse();
  expect(db.standings(s).recent[0]?.winnerId).toBe(s.members[1 - actor]?.id);
  depart(s, b.id);
  expect(projection(s, a.id).table).toBeUndefined();
  expect(authenticate(s, "new", b.profile, b.hash, "invite", now)).toBe(4003);
});
test("longest standing owner, requester timeout and connection fencing", () => {
  const { s, a, b } = fixture();
  const c = participant("third", 2, a.profile, now + 2, "c");
  s.members.push(c);
  authenticate(s, "new", a.profile, "new", s.invite, now);
  const id = s.pending[0]?.id;
  if (!id) throw Error("Missing request");
  pruneSaved(s, now + 900000, () => true);
  expect(manage(s, { type: "approve", id }, "", now + 900000)).toBeFalse();
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
  expect(b.seat).toBe(1);
  admit(s, b, "replacement", b.profile, now);
  pruneSaved(s, now, (key) => key !== "b");
  expect(b.online).toBeTrue();
  depart(s, b.id);
  depart(s, c.id);
  expect(s.members).toHaveLength(0);
  expect(s.inviteUntil).toBe(0);
});
test("Snakes progress and resumed starts require both members and keep identity", () => {
  const { s, begin, cmd, a, b, db } = fixture("snakes-ladders");
  const matchId = begin();
  const progress = { type: "progress" as const, matchId, move: 2 };
  gameCommand(s, a, progress, db, now + 1);
  expect(s.lastPlayedAt).toBe(now);
  gameCommand(s, b, progress, db, now + 2);
  expect(s.lastPlayedAt).toBe(now + 2);
  cmd(1, "pause");
  expect(begin(now + 3)).toBe(matchId);
  expect(s.lastPlayedAt).toBe(now + 2);
});
test("Snakes cannot score or renew before ever entering play", () => {
  const { s, a, cmd, db } = fixture("snakes-ladders");
  cmd(0, "ready");
  cmd(1, "ready");
  cmd(0, "start");
  const matchId = s.active?.matchId;
  if (!matchId) throw Error("Missing match");
  pruneSaved(s, now + 10001, () => true);
  expect(
    db.report(
      s,
      a.id,
      { type: "finish", game: "snakes-ladders", matchId, winnerId: a.id },
      now + 10002,
    ),
  ).toBeUndefined();
  expect(s.lastPlayedAt).toBeNull();
  expect(s.lastGame).toBeNull();
});
test("inconsistent current schema is read-only", () => {
  const { s, begin } = fixture("poker");
  begin();
  expect(supported(s)).toBeTrue();
  for (const corrupt of [
    { active: null },
    { active: { ...s.active, seatToId: {} } },
    { active: { ...s.active, playerIds: [s.hostId, s.hostId] } },
    { table: { ...s.table, state: {} } },
    { table: { ...s.table, turn: null } },
    { phase: "result" },
    { phase: "lobby" },
    { members: [s.members[0], s.members[0]] },
    { members: s.members.map((m) => ({ ...m, awaySince: 42 })) },
    { members: s.members.map((m) => ({ ...m, joinedAt: undefined })) },
    { deadline: 1 },
    { authorityEpoch: 0 },
    { pending: [{}] },
    { nextOrdinal: 0 },
    { lastGame: "chess" },
    { active: { ...s.active, rulesVersion: 2 } },
    { active: { ...s.active, authorityEpoch: 8 } },
  ])
    expect(supported(Object.assign(structuredClone(s), corrupt))).toBeFalse();
});
test("active rules and authority are frozen at start", () => {
  const { s, begin } = fixture("poker");
  begin();
  expect(s.active).toMatchObject({ rulesVersion: 1, authorityEpoch: s.authorityEpoch });
});
test("game-specific private state and start deadlines must match the current codec", () => {
  const chase = fixture("card-chase");
  chase.begin();
  const cards = chase.s.table?.state as { deck: { draw: unknown[] } };
  cards.deck.draw[0] = { kind: "invalid" };
  expect(supported(chase.s)).toBeFalse();
  const poker = fixture("poker");
  poker.begin();
  poker.s.phase = "starting";
  poker.s.deadline = 1;
  expect(supported(poker.s)).toBeFalse();
  const dice = fixture("dice-sheet");
  dice.begin();
  const sheet = dice.s.table?.state as { sheetId: string };
  sheet.sheetId = "shapes";
  expect(supported(dice.s)).toBeFalse();
});
test("invitation and member hashes are never interchangeable", () => {
  const { s, a } = fixture();
  expect(authenticate(s, "new", a.profile, s.invite, s.invite, now)).toBe(4003);
  expect(authenticate(s, "new", a.profile, a.hash, a.hash, now)).toBe(4003);
  expect(authenticate(s, "new", a.profile, a.hash, s.invite, now)).toBe(a);
  a.hash = s.invite;
  expect(supported(s)).toBeFalse();
});
test("damaged Poker and Pair Flip state is rejected", () => {
  for (const game of ["poker", "pair-flip"] as const) {
    const { s, begin } = fixture(game);
    begin();
    Object.assign(
      s.table?.state as object,
      game === "poker" ? { dealer: 900 } : { claimed: Array(20).fill("p1") },
    );
    expect(supported(s)).toBeFalse();
  }
});
test("the roster names the same successor that receives ownership", () => {
  const { s, a, b } = fixture();
  expect(projection(s, a.id).successorId).toBe(b.id);
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
  expect(projection(s, b.id).successorId).toBeNull();
});
test("approval survives a lost first roster and invitation invalidation", () => {
  const { s, a, b } = fixture();
  s.selected = null;
  const request = authenticate(s, "new", a.profile, "guest", s.invite, now);
  if (typeof request === "number") throw Error("Request rejected");
  const invite = s.invite;
  expect(manage(s, { type: "approve", id: request.id }, "", now)).toBeTrue();
  const guest = s.members.find((m) => m.id === request.id)!;
  disconnect(s, guest, now);
  depart(s, b.id);
  expect(projection(s, a.id).successorId).toBeNull();
  expect(authenticate(s, "again", a.profile, "guest", invite, now)).toBe(guest);
  depart(s, a.id);
  expect(s.ownerId).toBe(guest.id);
  expect(authenticate(s, "wrong", a.profile, "wrong", invite, now)).toBe(4003);
  expect(authenticate(s, "removed", a.profile, b.hash, invite, now)).toBe(4003);
});
test("an established member succeeds ahead of an earlier unacknowledged approval", () => {
  const { s, a, b } = fixture();
  s.selected = null;
  const request = authenticate(s, "new", a.profile, "guest", s.invite, now);
  if (typeof request === "number") throw Error("Request rejected");
  expect(manage(s, { type: "approve", id: request.id }, "", now)).toBeTrue();
  b.joinedAt = now + 1;
  expect(projection(s, a.id).successorId).toBe(b.id);
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
});
