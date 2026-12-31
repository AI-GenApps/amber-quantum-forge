import { lobbyData, type Receipt, type SavedEvent } from "@repo/duo-protocol/saved-party";
import { streams } from "@repo/duo-protocol/stream";
import { random } from "./http";
import { playing } from "./lineup";
import type { Results } from "./results";
import { projection, type Saved } from "./saved-state";
import { frame } from "./tv-view";

type Meta = {
  viewer?: string;
  modern?: boolean;
  lastTools?: string;
  connection: string;
  until: number;
  start: number;
  count: number;
  progress?: number;
  guessAt?: number;
};
export const info = (ws: WebSocket): Meta => ws.deserializeAttachment();

export function charge(ws: WebSocket, meta: Meta, progress: boolean) {
  if (Date.now() - meta.start >= 10000) {
    meta.start = Date.now();
    meta.count = 0;
    meta.progress = 0;
  }
  if (progress) meta.progress = (meta.progress ?? 0) + 1;
  else meta.count++;
  if (meta.count > 60 || (meta.progress ?? 0) > 300) return false;
  if (ws.readyState === 1) ws.serializeAttachment(meta);
  return true;
}
function deliver(fn: () => void) {
  try {
    fn();
  } catch {
    console.error("Saved room delivery failed");
  }
}
export function send(ws: WebSocket, data: SavedEvent) {
  if (ws.readyState === 1) deliver(() => ws.send(JSON.stringify(data)));
}
export function hostReady(s: Saved, sockets: WebSocket[]) {
  const host = s.members.find((m) => m.id === s.hostId);
  return (
    !!host?.online &&
    sockets.some(
      (ws) => ws.readyState === 1 && info(ws).connection === host.connection && info(ws).modern,
    )
  );
}
export function publish(
  sockets: Map<string, WebSocket>,
  effects: Array<() => void>,
  db: Results,
  now: number,
  state:
    | { deleted: true }
    | {
        deleted: false;
        s: Saved;
        publish: boolean;
        feed?: boolean;
        expired: Receipt[];
        finalTable?: Saved["table"];
      },
  waking = false,
) {
  for (const effect of effects) deliver(effect);
  const auth: number[] = [];
  const standings =
    !state.deleted && state.publish && state.s.members.length
      ? lobbyData.parse(db.standings(state.s))
      : null;
  for (const [connection, ws] of sockets) {
    if (ws.readyState !== 1) continue;
    deliver(() => {
      if (!info(ws).modern) return ws.close(4003);
      if (state.deleted) return ws.close(4001);
      const { s, expired } = state;
      const meta = info(ws);
      if (meta.viewer) {
        if (meta.viewer !== s.tv?.id) return ws.close(4001);
        if (standings || state.feed) ws.send(JSON.stringify(frame(s, db, now)));
        return;
      }
      const { until } = meta;
      if (until) {
        if (until <= now) ws.close(4008);
        else auth.push(until);
        return;
      }
      const m = s.members.find((p) => p.connection === connection);
      if (m) {
        if (standings) {
          send(ws, projection(s, m.id, state.finalTable));
          send(ws, standings);
        }
        if (standings || streams(s.active?.game)) {
          const streaming =
            streams(s.active?.game) &&
            s.active?.playerIds[0] === m.id &&
            !!s.tv &&
            [...sockets.values()].some((t) => info(t).viewer === s.tv?.id);
          const tools = {
            type: "roomTools" as const,
            ...(streaming ? { streaming: true } : {}),
            hostReady: hostReady(s, [...sockets.values()]),
            matchId: s.active?.matchId ?? null,
            change: s.active?.change ?? null,
          };
          const serialized = JSON.stringify(tools);
          if (meta.lastTools !== serialized || (waking && streaming)) {
            ws.send(serialized);
            ws.serializeAttachment({ ...meta, lastTools: serialized });
          }
        }
        for (const r of expired) send(ws, r);
      } else if (!s.pending.some((p) => p.connection === connection)) ws.close(4003);
    });
  }
  return auth;
}

export function accept(ctx: DurableObjectState) {
  const pair = new WebSocketPair();
  ctx.acceptWebSocket(pair[1]);
  pair[1].serializeAttachment({
    modern: true,
    connection: random(),
    until: Date.now() + 5000,
    start: Date.now(),
    count: 0,
  });
  return pair;
}
export function relay(
  ctx: DurableObjectState,
  s: Saved,
  m: Saved["members"][number],
  c: Extract<SavedEvent, { type: "signal" }>,
  after: (fn: () => void) => void,
): undefined {
  const players = playing(s);
  if (!players.includes(m)) return;
  const host = m === players[0];
  const target = players.find((t) => t.id === c.peer && t.online);
  if (
    !target ||
    host === (target === players[0]) ||
    host !== (c.kind === "offer") ||
    c.epoch !== (host ? target : m).epoch
  )
    return;
  const peer = ctx.getWebSockets().find((t) => info(t).connection === target.connection);
  if (peer) after(() => send(peer, { ...c, peer: m.id }));
}
