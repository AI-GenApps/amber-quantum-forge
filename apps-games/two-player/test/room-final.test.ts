import { type Frame, frame, type Seat } from "@repo/duo-protocol";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { preloadGame } from "../../two-player-shared/src/online/loader";
import { Lobby, type Recovery } from "../../two-player-shared/src/online/lobby";
import { saveLobby } from "../../two-player-shared/src/online/room";

const game = "tic-tac-toe";
const messages: { from: Seat; msg: Frame }[] = [];
const players = new Map<Seat, Lobby>();
function player(seat: Seat) {
  const l = players.get(seat);
  if (!l) throw Error("Missing match participant");
  return l;
}
let missed = false;
let lost = false;
function make(seat: Seat, saved?: Recovery) {
  const l = new Lobby(
    { game, games: [game], seat, room: "a".repeat(64), secret: "b".repeat(64), expires: 1000000 },
    () => {},
    undefined,
    () => ({
      listen: async () => {},
      send: (m) => messages.push({ from: seat, msg: frame.parse(structuredClone(m)) }),
      close: () => {},
      restart: () => {},
      diagnostics: null,
    }),
    saved,
  );
  players.set(seat, l);
  return l;
}
function deliver() {
  for (let next = messages.shift(); next; next = messages.shift()) {
    const { from, msg } = next;
    if (missed && msg.type === "state" && msg.state.phase === "match-end") continue;
    const l = player(from === "p1" ? "p2" : "p1");
    const board = l.match?.state;
    l.listener.receive(msg, false);
    if (board && !l.match) lost = true;
  }
}
function connect() {
  for (const p of players.values()) p.listener.open();
  deliver();
}
function ready() {
  for (const p of players.values()) p.ready();
  deliver();
}
function advance(ms: number) {
  vi.advanceTimersByTime(ms);
  deliver();
}
function play() {
  for (let round = 1; round <= 3; round++) {
    advance(5000);
    const moves = round === 2 ? [3, 0, 4, 1, 6, 2] : [0, 3, 1, 4, 2];
    for (const cell of moves) {
      const p = player(cell < 3 ? "p1" : "p2");
      expect(p.match?.submit({ cell })).toBe(true);
      deliver();
    }
  }
  advance(2000);
  expect(players.get("p1")?.result).toBeTruthy();
}
beforeEach(async () => {
  vi.stubEnv("VITE_DUO_GAMES", "*");
  await preloadGame(game);
  vi.useFakeTimers();
  missed = lost = false;
  make("p1");
  make("p2");
  connect();
  ready();
});
afterEach(() => {
  for (const p of players.values()) p.close();
  messages.length = 0;
  players.clear();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});
it("replays a missed final frame without removing the guest board or duplicating scores", () => {
  missed = true;
  play();
  const guest = player("p2");
  expect(guest.result).toBe("");
  for (const p of players.values()) p.listener.interrupted();
  missed = false;
  connect();
  expect(lost).toBe(false);
  expect(guest.match?.state?.phase).toBe("match-end");
  expect(guest.result).toBeTruthy();
  expect(guest.room.standings.p1).toBe(1);
  expect(guest.generation).toBe(players.get("p1")?.generation);
});
it.each(["p1", "p2"] as const)("rematches after %s reloads at result", async (seat) => {
  play();
  for (const p of players.values()) p.listener.interrupted();
  const prior = player(seat);
  make(seat, structuredClone(saveLobby(prior, undefined)));
  await Promise.resolve();
  connect();
  ready();
  advance(4500);
  const guest = player("p2");
  expect(guest.match?.state?.phase).toBe("playing");
  expect(guest.match?.submit({ cell: 0 })).toBe(true);
  deliver();
  expect(players.get("p1")?.match?.state?.revision).toBe(1);
});

it("keeps the previous view while the new generation's first snapshot is in flight", () => {
  play();
  const guest = player("p2");
  guest.match?.rematch(guest.generation);
  expect(guest.match?.state?.view).toBeTruthy();
});
