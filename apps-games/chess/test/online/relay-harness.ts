import { createMemoryAdapter } from "@web-games/kit";
import { vi } from "vitest";
import type { OnlineSession } from "../../src/online/session-types";
import type { FakeSocket } from "./helpers";
import { createWorld, RELAY_URL, type World } from "./world";

/** The local clock the sessions read, and the sessions to stop after each test. */
export const state = { nowMs: 1_000, sessions: [] as OnlineSession[] };

export const resetHarness = (): void => {
  state.nowMs = 1_000;
  state.sessions = [];
};

export const stopSessions = (): void => {
  for (const session of state.sessions) session.stop();
};

export const open = (configure: (world: World) => void = () => undefined) => {
  const world = createWorld(createMemoryAdapter(), () => state.nowMs);
  world.relay.on = true;
  configure(world);
  const session = world.online.openSession("match-1");
  state.sessions.push(session);
  const relaySockets = (): FakeSocket[] => world.sockets.filter((s) => s.url === RELAY_URL);
  const legacySockets = (): FakeSocket[] =>
    world.sockets.filter((s) => s.url.startsWith("wss://api.test/api/chess/ws"));
  const matchReads = (): number =>
    world.requests.filter((r) => r === "GET /api/games/chess/matches/match-1").length;
  return { world, session, relaySockets, legacySockets, matchReads };
};

export const hello = (seq: number) => ({
  type: "hello",
  protocol: 1,
  room: "chess:match-1",
  seq,
});
export const send = (socket: FakeSocket, frame: Record<string, unknown>): void =>
  socket.onmessage?.({ data: JSON.stringify(frame) });
export const event = (seq: number, type: string, payload: Record<string, unknown>) => ({
  t: "event",
  matchId: "match-1",
  seq,
  type,
  actorUid: null,
  clientId: null,
  payload,
  createdAt: "2026-12-17T12:00:05.000Z",
});
export const relayEvents = (seq: number, ...events: unknown[]) => ({
  type: "event",
  seq,
  payload: { events },
});
export const movePayload = (uci: string, color: "white" | "black", ply: number) => ({
  uci,
  san: uci,
  color,
  ply,
  fen: "f",
  whiteMs: 290_000,
  blackMs: 300_000,
});

/** Advances both clocks and lets the fetch and socket promises settle. */
export const tick = async (ms: number): Promise<void> => {
  state.nowMs += ms;
  await vi.advanceTimersByTimeAsync(ms);
};
