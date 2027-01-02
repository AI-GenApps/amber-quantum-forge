import { auth, manifest, type Roster, support } from "@repo/duo-protocol/party";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { preloadGame } from "../../two-player-shared/src/online/loader";
import { Lobby } from "../../two-player-shared/src/online/lobby";
import { storageKey } from "../../two-player-shared/src/online/party/access";
import { Session } from "../../two-player-shared/src/online/party/session";
import { rememberGuest, restoreGuest } from "../../two-player-shared/src/online/room";

const key = "a".repeat(64) + "." + "b".repeat(64);
let sockets: Socket[] = [];
class Socket {
  readyState = 1;
  onopen?: () => void;
  onclose?: (ev: { code: number }) => void;
  onmessage?: (ev: { data: string }) => void;
  sent: string[] = [];
  constructor(readonly url: string) {
    sockets.push(this);
  }
  send(value: string) {
    this.sent.push(value);
  }
  close(code = 1006) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
  roster(extra: Partial<Roster> = {}) {
    const members = [1, 2].map((seat) => ({
      id: String(seat).repeat(64),
      seat,
      online: true,
      ready: false,
      epoch: sockets.length,
      until: 0,
    }));
    this.onmessage?.({
      data: JSON.stringify({
        type: "roster",
        members,
        you: members[0]?.id,
        phase: "playing",
        selected: manifest.game,
        generation: 1,
        revision: 3,
        limit: 5,
        pending: [],
        expires: 1000,
        inviteUntil: 0,
        suggestion: null,
        coordinated: true,
        ...extra,
      }),
    });
  }
}
function last() {
  const ws = sockets.at(-1);
  if (!ws) throw Error("No socket");
  return ws;
}
let s: Session;
beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  vi.stubGlobal("WebSocket", Socket);
  s = new Session(true, () => {});
});
afterEach(() => {
  s.close();
  sessionStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("party-2 rollback accepts auth and retries authentication timeout", async () => {
  await s.begin(key, true);
  last().onopen?.();
  const raw = JSON.parse(last().sent[0] ?? "null");
  expect(auth.parse(raw)).toEqual({ type: "auth", secret: "b".repeat(64), ...support });
  expect(new URL(last().url).searchParams.get("lifecycle")).toBe("1");
  last().close(4008);
  await vi.advanceTimersByTimeAsync(1000);
  expect(sockets).toHaveLength(2);
  expect(s.error).toBe("");
});
it.each([
  manifest.game,
  "tic-tac-toe",
] as const)("never restarts %s if the host checkpoint is missing", async (selected) => {
  await s.begin(key, true);
  last().roster({ selected, phase: selected === manifest.game ? "paused" : "lobby" });
  expect(s.board).toBeUndefined();
  expect(last().sent.map((raw) => JSON.parse(raw).type)).toContain("abort");
  expect(sessionStorage.getItem(storageKey)).toBe("host:" + key);
});
it("reconciles a winning roll once per playing revision after a drop", async () => {
  await s.begin(key, true);
  s.board = { move: 17, winner: 1, die: 6, positions: [100, 34], turn: 1, seats: [1, 2] };
  sessionStorage.setItem(storageKey + ".state", JSON.stringify({}));
  last().roster({ generation: 0, phase: "paused" });
  last().roster({ generation: 0, phase: "playing" });
  last().roster({ generation: 0, phase: "playing" });
  expect(last().sent.map((raw) => JSON.parse(raw).type)).toEqual(["result"]);
});
it("a hidden page cannot acknowledge or start a race before a board exists", async () => {
  await s.begin(key, true);
  s.visibility(true);
  last().roster({ selected: manifest.game, phase: "starting" });
  expect(last().readyState).toBe(3);
  expect(s.connected).toBeFalsy();
  s.visibility(false);
  expect(sockets).toHaveLength(2);
});
it("a clock jump never discards recovery credentials", async () => {
  await s.begin(key, true);
  last().roster({ selected: null, phase: "lobby" });
  last().close();
  vi.setSystemTime(Date.now() + 99999999);
  await vi.advanceTimersByTimeAsync(1000);
  expect(sockets).toHaveLength(2);
  expect(sessionStorage.getItem(storageKey)).toBe("host:" + key);
});

it.each(["p1", "p2"] as const)("a mixed party at %s resumes on legacy readiness", async (seat) => {
  const game = "tic-tac-toe";
  await preloadGame(game);
  const send = vi.fn();
  const l = new Lobby(
    {
      game,
      games: [game],
      seat,
      room: "a".repeat(64),
      secret: "b".repeat(64),
      expires: Date.now() + 1000,
    },
    () => {},
    undefined,
    () => ({ send, listen: async () => {}, diagnostics: null, close: () => {}, restart: () => {} }),
  );
  l.status = "lobby";
  l.paused = true;
  l.ready();
  l.listener.receive({ type: "ready", generation: 0 }, false);
  expect(l.generation).toBe(1);
  expect(l.status).toBe("playing");
  l.close();
});
it("failed WebRTC with successful signalling backs off then stops without erasing the match", async () => {
  vi.stubGlobal(
    "RTCPeerConnection",
    class {
      createDataChannel() {
        return { readyState: "connecting", close: () => {} };
      }
      close() {}
      getConfiguration() {
        return {};
      }
      setConfiguration() {
        throw Error("broken ICE");
      }
    },
  );
  vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => ({ iceServers: [] }) }));
  s = new Session(true, () => {});
  await s.begin(key, true);
  s.board = { move: 8, winner: null, die: 3, positions: [33, 34], turn: 1, seats: [1, 2] };
  const opened: number[] = [];
  for (let i = 0; i < 360; i++) {
    if (sockets.length > opened.length) {
      opened.push(i);
      last().roster({ generation: 0 });
    }
    await vi.advanceTimersByTimeAsync(1000);
  }
  const count = sockets.length;
  await vi.advanceTimersByTimeAsync(30000);
  expect(sockets.length).toBe(count);
  expect(count).toBeGreaterThan(3);
  expect(count).toBeLessThan(35);
  expect(s.board?.move).toBe(8);
  expect(s.peerUnavailable).toBe(true);
  expect(sessionStorage.getItem(storageKey)).toBe("host:" + key);
});

it("legacy pair recovery ignores device clock skew", () => {
  const value = {
    seat: "p2" as const,
    room: "a".repeat(64),
    secret: "b".repeat(64),
    game: null,
    games: [],
    expires: 1000,
  };
  rememberGuest(value);
  expect(restoreGuest()).toEqual(value);
});
it.each([
  "snakes-ladders",
  "tic-tac-toe",
] as const)("initially hidden %s cannot join a start barrier", async (selected) => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  try {
    s = new Session(true, () => {});
    await s.begin(key, true);
    last().roster({ selected, phase: "starting" });
    expect(last().readyState).toBe(3);
    for (const command of ["ready", "start", "ack"]) s.act(command);
    expect(last().sent).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(31000);
    expect(sockets).toHaveLength(1);
    s.visibility(false);
    expect(sockets).toHaveLength(2);
  } finally {
    hidden.mockRestore();
  }
});
it.each([
  false,
  true,
])("Palm Slap uses the negotiated resume window (coordinated %s)", async (coordinated) => {
  const game = "palm-slap";
  await preloadGame(game);
  const send = vi.fn();
  const l = new Lobby(
    {
      game,
      games: [game],
      seat: "p1",
      room: "a".repeat(64),
      secret: "b".repeat(64),
      expires: 1000,
    },
    () => {},
    undefined,
    () => ({ send, listen: async () => {}, diagnostics: null, close: () => {}, restart: () => {} }),
    undefined,
    coordinated,
  );
  l.status = "lobby";
  l.paused = true;
  for (let i = 0; i < 3; i++) l.timing.record(i, i + 1, i + 2);
  l.ready();
  l.listener.receive({ type: "ready", generation: 0 }, false);
  expect(send).toHaveBeenLastCalledWith({
    type: "start",
    generation: 0,
    at: performance.now() + (coordinated ? 3000 : 750),
  });
  l.listener.receive({ type: "ackStart", generation: 0 }, false);
  await vi.advanceTimersByTimeAsync(coordinated ? 3000 : 750);
  expect(l.status).toBe("playing");
  expect(l.generation).toBe(1);
  l.close();
});

const board = (seq: number, turn = 1): Partial<Roster> => ({
  selected: "poker",
  table: {
    game: "poker",
    turn,
    winner: null,
    seq,
    view: {
      board: [],
      pot: 0,
      bet: null,
      players: [1, 2].map((seat) => ({
        seat,
        chips: 100,
        paid: 0,
        folded: false,
        cards: [],
        won: 0,
      })),
    },
  },
});
const moves = (ws: Socket) =>
  ws.sent.map((raw) => JSON.parse(raw)).filter((m) => m.type === "move");

it("sends a move once more after a silent connection loss", async () => {
  await s.begin(key, true);
  last().roster(board(4));
  expect(s.move("call")).toBe(true);
  await vi.advanceTimersByTimeAsync(4900);
  expect(sockets).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(200);
  expect(sockets).toHaveLength(2);
  last().roster(board(4));
  last().roster(board(4));
  expect(moves(last())).toMatchObject([{ seq: 4, action: "call" }]);
  await vi.advanceTimersByTimeAsync(6000);
  expect(sockets).toHaveLength(2);
});
it.each(["answered", "lost answer"])("never repeats a move that counted: %s", async (kind) => {
  await s.begin(key, true);
  last().roster(board(4));
  s.move("call");
  if (kind === "answered") last().roster(board(5, 2));
  await vi.advanceTimersByTimeAsync(5100);
  expect(sockets).toHaveLength(kind === "answered" ? 1 : 2);
  last().roster(board(5, 2));
  expect(moves(sockets[0] as Socket)).toHaveLength(1);
  if (sockets[1]) expect(moves(sockets[1])).toHaveLength(0);
});
