import { expect, test } from "bun:test";
import { tvFrame } from "@repo/duo-protocol/tv";
import { digest, random } from "../src/http";
import { publish } from "../src/saved-delivery";
import { participant } from "../src/saved-state";
import { acceptFeed } from "../src/tv-games";
import { fixture, now } from "./saved-fixture";
import { setup } from "./saved-runtime";

test("raw Poker frames expose only community cards then live showdown hands, never folds or the next deal", () => {
  const { s, db, cmd, a } = fixture("poker");
  s.members.push(participant(random(), 5, a.profile, now, random()));
  const ws = setup().socket(random());
  s.tv = { id: random(), hash: random(), by: a.id };
  ws.serializeAttachment({ ...ws.deserializeAttachment(), viewer: s.tv.id });
  const raw: string[] = [];
  ws.send = (data) => raw.push(String(data));
  function inspect() {
    publish(new Map([["tv", ws]]), [], db, now, { deleted: false, s, publish: true, expired: [] });
    const text = raw.pop()!;
    expect(text).not.toMatch(/"(cards|deck|state|bet|secret|hash|invite|id|connection)"/);
    const screen = tvFrame.parse(JSON.parse(text));
    const t = s.table!;
    if (t.game !== "poker") throw Error("Wrong game");
    const p = t.state.settled ? screen.last?.poker : screen.poker;
    expect(p?.community).toEqual(t.state.board);
    expect(p?.dealer).toBe(t.seats[t.state.dealer]);
    expect(p?.players).toHaveLength(3);
    const live = t.state.players.filter((m) => !m.folded);
    t.state.players.forEach((m, i) => {
      const exposed = t.state.settled && live.length > 1 && !m.folded;
      const reveal = p!.players[i]!.reveal;
      expect(reveal?.pair).toEqual(exposed ? [m.cards[0]!, m.cards[1]!] : undefined);
      expect(!!reveal?.label).toBe(exposed);
    });
    if (!t.state.settled) expect(text).not.toContain('"reveal"');
    return p!;
  }
  function begin() {
    for (const i of [0, 1, 2]) cmd(i, "ready");
    cmd(0, "start");
    for (const i of [0, 1, 2]) cmd(i, "ack");
    expect(inspect().community).toEqual([]);
  }
  function move(action: string | number) {
    const t = s.table!;
    expect(
      cmd(
        s.members.findIndex((m) => m.seat === t.turn),
        "move",
        { action, seq: t.seq, matchId: s.active!.matchId },
      ),
    ).toBe(true);
    return inspect();
  }
  begin();
  move("fold");
  move("call");
  for (const n of [3, 3, 4, 4, 5, 5, 5]) expect(move("call").community).toHaveLength(n);
  expect(s.phase).toBe("result");
  begin();
  expect(move(1000).players.some((p) => p.last === "All in")).toBe(true);
  move("fold");
  expect(move("call").players.filter((p) => p.reveal)).toHaveLength(2);
  begin();
  move("fold");
  expect(move("fold").players.every((p) => !p.reveal)).toBe(true);
  begin();
});

function progress(matchId: string, move = 1) {
  return {
    type: "progress" as const,
    matchId,
    move,
    feed: {
      game: "snakes-ladders" as const,
      board: {
        seats: [1, 4],
        positions: [2, 0],
        turn: move % 2 ? 4 : 1,
        die: 2,
        winner: null,
        move,
      },
    },
  };
}
test("only the current leader can supply a bounded feed for this match", () => {
  const { s, a, finish } = setup(true);
  const b = s.members[1]!;
  const c = progress(finish.matchId);
  expect(acceptFeed(s, random(), c, now)).toBe(false);
  expect(acceptFeed(s, b.id, c, now)).toBe(false);
  expect(acceptFeed(s, a.id, progress(random()), now)).toBe(false);
  for (const patch of [
    { seats: [1, 2] },
    { turn: 1 },
    { positions: [123, 0] },
    { die: 0 },
    { move: 3 },
    { deck: [] },
  ]) {
    expect(
      acceptFeed(s, a.id, { ...c, feed: { ...c.feed, board: { ...c.feed.board, ...patch } } }, now),
    ).toBe(false);
  }
  for (let move = 1; move <= 4; move++)
    expect(acceptFeed(s, a.id, progress(c.matchId, move), now)).toBe(true);
  expect(acceptFeed(s, a.id, progress(c.matchId, 5), now)).toBe(false);
  expect(acceptFeed(s, a.id, progress(c.matchId, 5), now + 100)).toBe(true);
  expect(acceptFeed(s, a.id, progress(c.matchId, 4), now + 500)).toBe(false);
});
test("late TV gets the latest move, bad snapshots do not block progress or change play", async () => {
  const { state, host, guest, socket, send, finish, gate } = setup(true);
  const secret = random();
  const s = state();
  s.tv = { id: random(), by: s.ownerId, hash: await digest(secret) };
  const c = progress(finish.matchId);
  await send(host, c);
  const raw: string[] = [];
  const ws = socket(random());
  ws.serializeAttachment({ ...ws.deserializeAttachment(), until: Date.now() + 5000 });
  ws.send = (v) => raw.push(String(v));
  await send(ws, { type: "view", secret });
  const read = () => tvFrame.parse(JSON.parse(raw.at(-1)!));
  expect(read().race).toEqual(c.feed.board);
  expect(read().turn).toBe(4);
  const count = raw.length;
  await send(guest, progress(c.matchId, 2));
  await send(host, { ...progress(c.matchId, 2), feed: { bad: true } });
  expect(raw.length).toBe(count);
  expect(state().active?.progress).toBe(2);
  await send(host, progress(c.matchId, 3));
  expect(read().race?.move).toBe(3);
  gate.resolve();
  await send(guest, finish);
  expect(read().race?.move).toBe(3);
  expect(read().last).toBeUndefined();
  const board = { ...c.feed.board, positions: [100, 4], winner: 1, turn: 1, move: 5 };
  await send(host, { ...finish, feed: { ...c.feed, board } });
  expect(read().last?.race).toEqual(board);
  expect(read().last?.winner).toBe("Sun");
});
test("a host transfer invalidates the old leader and prior board", async () => {
  const { host, guest, state, send, finish, a } = setup(true);
  const b = state().members[1]!;
  await send(host, progress(finish.matchId));
  await send(host, { type: "abort", revision: state().revision, generation: state().generation });
  const requestId = random();
  const { revision, sequence } = state();
  await send(host, {
    type: "prepareExit",
    action: "makeHost",
    requestId,
    revision,
    sequence,
    successorId: b.id,
  });
  const permit = state().members[0]!.exit!.permit;
  await send(host, { type: "makeHost", permit, revision, requestId });
  expect(state().hostId).toBe(b.id);
  const command = (ws: WebSocket, type: string, extra = {}) =>
    send(ws, { type, revision: state().revision, generation: state().generation, ...extra });
  await command(guest, "select", { game: "snakes-ladders" });
  for (const ws of [host, guest]) await command(ws, "ready");
  await command(guest, "start");
  for (const ws of [host, guest]) await command(ws, "ack");
  const c = progress(state().active!.matchId);
  c.feed.board.turn = 1;
  await send(host, c);
  expect(state().active?.feed).toBeUndefined();
  expect(state().active?.playerIds[1]).toBe(a.id);
  await send(guest, c);
  expect(state().active?.feed?.value).toEqual(c.feed);
});
