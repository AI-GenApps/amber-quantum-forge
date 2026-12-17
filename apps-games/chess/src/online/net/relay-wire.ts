import type { ServerFrame, WireEvent } from "../wire";

type EventFrame = Extract<ServerFrame, { t: "event" }>;

/// The relay's protocol v1 (docs-internal/architecture/match-relay.md), as far as the client uses
/// it. Mirrors `packages/match-core/src/relay`; the client never imports server code.

export const RELAY_SUBPROTOCOL = "match.v1";
export const RELAY_BEARER_PREFIX = "bearer.";

export type RelayFrame =
  | {
      readonly type: "hello";
      readonly protocol: number;
      readonly room: string;
      readonly seq: number;
    }
  | { readonly type: "event"; readonly seq: number; readonly payload: unknown }
  | { readonly type: "presence"; readonly seats: readonly number[] }
  | { readonly type: "resync_required"; readonly seq: number }
  | { readonly type: "pong" }
  | { readonly type: "error"; readonly code: string; readonly message: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** Reads one relay frame; null for anything that is not a known, well-formed frame. */
export const parseRelayFrame = (text: string): RelayFrame | null => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(json)) return null;
  switch (json.type) {
    case "hello":
      return isCount(json.seq) && typeof json.room === "string"
        ? { type: "hello", protocol: Number(json.protocol), room: json.room, seq: json.seq }
        : null;
    case "event":
      return isCount(json.seq) ? { type: "event", seq: json.seq, payload: json.payload } : null;
    case "presence":
      return {
        type: "presence",
        seats: Array.isArray(json.seats) ? json.seats.filter(isCount) : [],
      };
    case "resync_required":
      return isCount(json.seq) ? { type: "resync_required", seq: json.seq } : null;
    case "pong":
      return { type: "pong" };
    case "error":
      return {
        type: "error",
        code: typeof json.code === "string" ? json.code : "error",
        message: typeof json.message === "string" ? json.message : "",
      };
    default:
      return null;
  }
};

const EVENT_TYPES: ReadonlySet<string> = new Set([
  "started",
  "move",
  "ended",
  "draw_offered",
  "draw_declined",
  "rematch_offered",
  "rematch_accepted",
  "chat",
]);

/**
 * The chess events one relay `event` frame carries: `{ events: [event frame, ...] }`, the events of
 * one commit in game-sequence order. Entries that are not events are skipped. The result is shaped
 * like the Vercel socket's `event` frames, so the session applies both the same way; they carry no
 * `replay` mark (the game `seq` tells the session what it already holds).
 */
export const chessEventsOf = (payload: unknown): EventFrame[] => {
  if (!isRecord(payload) || !Array.isArray(payload.events)) return [];
  const out: EventFrame[] = [];
  for (const entry of payload.events) {
    if (!isRecord(entry)) continue;
    if (!isCount(entry.seq) || typeof entry.type !== "string" || !EVENT_TYPES.has(entry.type)) {
      continue;
    }
    out.push({
      t: "event",
      matchId: typeof entry.matchId === "string" ? entry.matchId : "",
      seq: entry.seq,
      type: entry.type as WireEvent["type"],
      actorUid: null,
      clientId: null,
      payload: isRecord(entry.payload) ? entry.payload : {},
      createdAt: typeof entry.createdAt === "string" ? entry.createdAt : "",
    });
  }
  return out;
};
