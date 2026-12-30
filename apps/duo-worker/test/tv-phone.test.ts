import { expect, test } from "bun:test";
import { phoneBoards } from "@repo/duo-protocol/games";
import { publicFeed } from "@repo/duo-protocol/tv";
import { random } from "../src/http";
import { participant } from "../src/saved-state";
import { acceptFeed } from "../src/tv-games";
import { frame } from "../src/tv-view";
import { fixture, now } from "./saved-fixture";
import { setup } from "./saved-runtime";

for (const game of phoneBoards) {
  test(game + " opens with only its public starting position", () => {
    const { s, db, cmd } = fixture(game);
    cmd(0, "pairReady");
    cmd(1, "pairReady");
    const screen = frame(s, db, now);
    const p = screen.phone!;
    expect(p.game).toBe(game);
    expect(screen.turn).toBe(1);
    expect(p.board.seats).toEqual([1, 4]);
    expect(p.board.round).toBe(1);
    expect(p.board.move).toBe(0);
    const v = p.board.view;
    expect(v).not.toHaveProperty("you");
    expect(
      publicFeed.safeParse({ ...p, board: { ...p.board, view: { ...v, hand: [] } } }).success,
    ).toBe(false);
    switch (p.game) {
      case "tic-tac-toe":
        expect(p.board.view.board.cells).toEqual(Array(9).fill(null));
        break;
      case "four-in-a-row":
        expect(p.board.view.board.cells).toEqual(Array(42).fill(null));
        break;
      case "super-tic-tac-toe":
        expect(p.board.view.cells).toEqual(Array(81).fill(null));
        expect(p.board.view.forced).toBeNull();
        break;
      case "mancala":
        expect(p.board.view.pits).toEqual({ p1: Array(6).fill(4), p2: Array(6).fill(4) });
        break;
      case "bubble-nim":
        expect(p.board.view.left).toBe(36);
        break;
      case "dots-and-boxes":
        expect(p.board.view.lines).toEqual(Array(60).fill(null));
        break;
      case "reversi":
        expect(p.board.view.counts).toEqual({ p1: 2, p2: 2 });
        break;
    }
  });
}
function first(matchId: string) {
  const view = {
    board: { width: 3, height: 3, cells: ["p1", ...Array(8).fill(null)] },
    turn: "p2",
    winner: null,
    line: null,
  };
  const board = { seats: [1, 4], move: 1, round: 1, scores: { p1: 0, p2: 0 }, view };
  return {
    type: "progress" as const,
    matchId,
    move: 1,
    feed: { game: "tic-tac-toe" as const, board },
  };
}
test("only the current pair leader can publish a legal move", () => {
  const { s, a, b, begin, db } = fixture();
  const c = first(begin());
  const { board } = c.feed;
  expect(acceptFeed(s, b.id, c, now)).toBe(false);
  expect(acceptFeed(s, a.id, first(random()), now)).toBe(false);
  for (const patch of [
    { seats: [4, 1] },
    { seats: [1, 2] },
    { round: 2 },
    { scores: { p1: 1, p2: 0 } },
    { view: { ...board.view, turn: "p1" } },
    { view: { ...board.view, winner: "p1" } },
    { view: { ...board.view, board: { ...board.view.board, cells: Array(9).fill("p1") } } },
  ]) {
    expect(
      acceptFeed(s, a.id, { ...c, feed: { ...c.feed, board: { ...board, ...patch } } }, now),
    ).toBe(false);
  }
  expect(acceptFeed(s, a.id, c, now)).toBe(true);
  expect(acceptFeed(s, a.id, c, now)).toBe(false);
  expect(frame(s, db, now)).toMatchObject({ phone: c.feed, lastCell: 0, turn: 4 });
});
test("invalid board cannot block a vote or a finish, stale sockets cannot publish", async () => {
  const { state, host, guest, gate, finish, send, socket } = setup();
  const c = first(finish.matchId);
  await send(socket(random()), c);
  expect(state().active?.feed).toBeUndefined();
  await send(host, { ...c, feed: { bad: true } });
  await send(guest, c);
  expect(state().active?.progress).toBe(1);
  expect(state().active?.feed).toBeUndefined();
  gate.resolve();
  await send(host, { ...finish, feed: c.feed });
  await send(guest, finish);
  expect(state().finished?.phone).toBeUndefined();
  expect(state().active).toBeNull();
});
test("a burst coalesces for the viewer and a mismatched finish cannot replace the last position", () => {
  const { s, a, b, db, begin } = fixture();
  const matchId = begin();
  const c = first(matchId);
  const board = c.feed.board;
  for (const [i, cell] of [0, 3, 1, 4, 2].entries()) {
    const v = board.view;
    v.board.cells[cell] = i % 2 ? "p2" : "p1";
    v.turn = i % 2 ? "p1" : "p2";
    const view = i === 4 ? { ...v, line: [0, 1, 2], winner: "p1" } : v;
    const move = i + 1;
    const scores = { p1: i === 4 ? 1 : 0, p2: 0 };
    const feed = { game: c.feed.game, board: { ...board, view, move, scores } };
    expect(acceptFeed(s, a.id, { ...c, move, feed }, now)).toBe(i < 4);
  }
  expect(s.active?.feed?.pending).toBe(now + 100);
  expect(frame(s, db, now).phone?.board.move).toBe(5);
  const finish = {
    type: "finish" as const,
    game: c.feed.game,
    matchId,
    winnerId: b.id,
    feed: s.active?.feed?.value,
  };
  db.report(s, b.id, finish, now);
  expect(acceptFeed(s, a.id, finish, now)).toBe(false);
  db.report(s, a.id, finish, now);
  expect(frame(s, db, now).last?.phone).toBeUndefined();
});
test("a lost burst and an invalid submission recover on the next position and finish", async () => {
  const { state, host, guest, finish, gate, send, db } = setup();
  const c = first(finish.matchId);
  await send(host, c);
  const { board } = c.feed;
  const cells = ["p1", "p1", null, "p2", "p2", null, null, null, null];
  const view = { ...board.view, turn: "p1", board: { ...board.view.board, cells } };
  const feed = { ...c.feed, board: { ...board, move: 4, view, lastCell: 4 } };
  await send(host, { ...c, move: 3, feed: { bad: true } });
  await send(guest, { ...c, move: 3 });
  expect(state().active?.progress).toBe(3);
  await send(host, { ...c, move: 4, feed });
  expect(frame(state(), db, now)).toMatchObject({ phone: feed, lastCell: 4, turn: 1 });
  gate.resolve();
  const final = {
    ...feed,
    board: {
      ...feed.board,
      move: 18,
      round: 3,
      lastCell: 2,
      scores: { p1: 3, p2: 0 },
      view: {
        ...view,
        board: { ...view.board, cells: cells.map((v, i) => (i === 2 ? "p1" : v)) },
        turn: "p2",
        winner: "p1",
        line: [0, 1, 2],
      },
    },
  };
  await send(guest, finish);
  await send(host, { ...finish, feed: final });
  const time = Date.now();
  expect(frame(state(), db, time).last).toMatchObject({ phone: final, lastCell: 2 });
  expect(frame(state(), db, time + 20001).last?.phone).toBeUndefined();
});
test("a watcher cannot vote or publish and a disputed result clears the pending position", async () => {
  const { s, host, guest, finish, gate, send, state, db, socket } = setup();
  const watcher = participant(random(), 5, s.members[0]!.profile, now, random());
  s.pair = s.active!.playerIds;
  s.members.push(watcher);
  const c = first(finish.matchId);
  await send(socket(watcher.connection), c);
  expect(state().active?.votes).toEqual({});
  await send(host, c);
  expect(state().active?.feed?.value).toEqual(publicFeed.parse(c.feed));
  gate.resolve();
  await send(host, finish);
  expect(frame(state(), db, now)).toMatchObject({ phone: c.feed });
  await send(guest, { ...finish, winnerId: null });
  expect(state().finished?.phone).toBeUndefined();
  expect(frame(state(), db, now).phone).toBeUndefined();
});
test("a delayed board wakes viewers once without refreshing the phones, then clears on reset", async () => {
  const { s, host, guest, socket, party, alarm, state, finish, send } = setup();
  const c = first(finish.matchId);
  s.tv = { id: random(), hash: random(), by: s.ownerId };
  const viewer = socket(random());
  viewer.serializeAttachment({ ...viewer.deserializeAttachment(), viewer: s.tv.id });
  const frames: string[] = [],
    phones: string[] = [];
  viewer.send = (data) => frames.push(String(data));
  host.send = guest.send = (data) => phones.push(String(data));
  s.active!.feed = { value: publicFeed.parse(c.feed), next: now, pending: now };
  await party.run();
  expect(JSON.parse(frames[0]!)).toMatchObject({ phone: c.feed });
  expect(state().active?.feed?.pending).toBeUndefined();
  expect(alarm()).toBeGreaterThan(now + 100);
  await party.run();
  expect(frames).toHaveLength(1);
  expect(phones).toHaveLength(0);
  state().active!.feed!.pending = now + 1000;
  const { revision, generation } = state();
  await send(host, { type: "reset", revision, generation });
  expect(state().active).toBeNull();
  expect(JSON.parse(frames.at(-1)!)).not.toHaveProperty("phone");
  expect(alarm()).not.toBe(now + 1000);
});
