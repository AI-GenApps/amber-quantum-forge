import { expect, test } from "bun:test";
import { random } from "../src/http";
import { TvStream } from "../src/tv-stream";
import { setup } from "./saved-runtime";

function scenario() {
  const { s, a, host, guest, socket } = setup();
  const b = s.members[1]!;
  if (!s.active) throw Error("No saved match");
  s.selected = s.active.game = "rock-paper-scissors";
  s.tv = { id: random(), hash: random(), by: a.id };
  const tv = socket(random()),
    other = socket(random());
  tv.serializeAttachment({ ...tv.deserializeAttachment(), viewer: s.tv.id });
  other.serializeAttachment({ ...other.deserializeAttachment(), viewer: random() });
  const sockets = new Map([
    [a.connection, host],
    [b.connection, guest],
    ["tv", tv],
    ["other", other],
  ]);
  const relay = new TvStream();
  const frames: string[] = [],
    wrong: string[] = [];
  tv.send = (data) => frames.push(String(data));
  for (const ws of [host, guest, other]) ws.send = (data) => wrong.push(String(data));
  relay.sync(s, sockets);
  const value = {
    game: s.selected,
    matchId: s.active.matchId,
    tick: 1,
    phase: "playing",
    round: 1,
    scores: { p1: 0, p2: 0 },
    countdown: 0,
    winner: null,
    view: { locked: [true, false], beat: 2, revealed: null, own: "rock", past: ["paper"] },
  };
  const packet = (tick: number) => "tv:" + JSON.stringify({ ...value, tick });
  return { s, host, guest, tv, other, sockets, relay, frames, wrong, packet, value };
}
test("only leader to authorized viewer for this game and match without room mutation", () => {
  const { s, host, guest, tv, other, relay, frames, wrong, packet, value } = scenario();
  const before = JSON.stringify(s);
  for (const ws of [guest, tv, other]) relay.receive(ws, packet(1), 0);
  for (const patch of [
    { matchId: random() },
    { game: "fleet-hunt" },
    { game: "carrom" },
    { extra: "x".repeat(8192) },
  ])
    relay.receive(host, "tv:" + JSON.stringify({ ...value, ...patch }), 0);
  expect(frames).toHaveLength(0);
  for (let i = 1; i <= 180; i++) {
    relay.receive(host, packet(i), i * 100);
    relay.receive(tv, "seen:" + i, i * 100);
  }
  expect(frames).toHaveLength(180);
  for (const frame of frames)
    expect(JSON.parse(frame).frame.view).toEqual({
      locked: [true, false],
      beat: 2,
      revealed: null,
    });
  expect(wrong).toEqual([]);
  expect(JSON.stringify(s)).toBe(before);
  expect(host.deserializeAttachment().count).toBe(0);
});
test("bounded outstanding pictures coalesce a slow TV and replay only latest", () => {
  const { s, host, tv, sockets, relay, frames, packet } = scenario();
  for (let i = 1; i <= 20; i++) relay.receive(host, packet(i), i * 100);
  expect(frames).toHaveLength(3);
  for (const seq of [1, 2, 3]) relay.receive(tv, "seen:" + seq, 2100);
  expect(JSON.parse(frames[3]!).frame.tick).toBe(20);
  sockets.delete("tv");
  relay.sync(s, sockets);
  relay.receive(host, packet(21), 2200);
  sockets.set("tv", tv);
  relay.sync(s, sockets);
  expect(JSON.parse(frames[4]!).frame.tick).toBe(20);
});
test("rate limit and replacement leader are independent of votes", () => {
  const { s, host, guest, tv, sockets, relay, frames, packet } = scenario();
  for (let i = 1; i <= 100; i++) {
    relay.receive(host, packet(i), 0);
    relay.receive(tv, "seen:" + i, 0);
  }
  expect(frames).toHaveLength(4);
  s.active!.playerIds.reverse();
  relay.sync(s, sockets);
  relay.receive(host, packet(101), 500);
  relay.receive(guest, packet(102), 500);
  relay.receive(guest, packet(101), 600);
  expect(frames).toHaveLength(5);
  expect(JSON.parse(frames[4]!).frame.tick).toBe(102);
});
test("a cold paused room accepts one replacement picture and changes matches cleanly", () => {
  const { s, host, sockets, frames, packet, value } = scenario();
  s.phase = "paused";
  const cold = new TvStream();
  cold.sync(s, sockets);
  cold.receive(host, packet(90), 0);
  cold.receive(host, packet(91), 100);
  expect(frames).toHaveLength(1);
  s.phase = "playing";
  s.active!.matchId = random();
  cold.sync(s, sockets);
  cold.receive(host, packet(92), 200);
  expect(frames).toHaveLength(1);
  value.matchId = s.active!.matchId;
  cold.receive(host, packet(1), 300);
  expect(JSON.parse(frames[1]!).frame.tick).toBe(1);
});
