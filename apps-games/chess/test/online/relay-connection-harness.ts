import type { ConnectionStatus } from "../../src/online/net/connection";
import { createRelayConnection } from "../../src/online/net/relay-connection";
import type { RelayGrants } from "../../src/online/net/relay-grant";
import type { ServerFrame } from "../../src/online/wire";
import { type FakeSocket, socketFactory } from "./helpers";

export const URL = "wss://relay.test/v1/ws";

export const setup = (grants?: RelayGrants) => {
  const sockets = socketFactory();
  const statuses: ConnectionStatus[] = [];
  const frames: ServerFrame[] = [];
  const log = { resyncs: 0, unavailable: 0 };
  const issued: boolean[] = [];
  const match = { active: true };
  const source: RelayGrants = grants ?? {
    get: async (fresh) => {
      issued.push(fresh);
      return { token: `tok-${issued.length}`, url: URL };
    },
  };
  const connection = createRelayConnection({
    grants: source,
    factory: sockets.factory,
    onFrame: (frame) => frames.push(frame),
    onStatus: (status) => statuses.push(status),
    onResync: () => {
      log.resyncs += 1;
    },
    onUnavailable: () => {
      log.unavailable += 1;
    },
    isActive: () => match.active,
    random: () => 0,
  });
  return { ...sockets, connection, statuses, frames, log, issued, match };
};

export const relay = (socket: FakeSocket, frame: Record<string, unknown>): void =>
  socket.onmessage?.({ data: JSON.stringify(frame) });

export const hello = (seq: number) => ({ type: "hello", protocol: 1, room: "chess:match-1", seq });

export const moveEvent = (seq: number, uci: string) => ({
  t: "event",
  matchId: "match-1",
  seq,
  type: "move",
  actorUid: null,
  clientId: null,
  payload: { uci, color: seq % 2 === 0 ? "white" : "black", ply: seq - 1 },
  createdAt: "2026-12-17T12:00:00.000Z",
});
