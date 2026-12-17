import type { DeadlineKind, GameId } from "../types";
import { isValidGameId } from "./room";

/// Protocol v1 frames. Game payloads are opaque to the relay.

export type JoinFrame = { type: "join"; lastSeq: number };
export type PingFrame = { type: "ping" };
export type ClientFrame = JoinFrame | PingFrame;

export type HelloFrame = { type: "hello"; protocol: number; room: string; seq: number };
export type EventFrame = { type: "event"; seq: number; payload: unknown };
export type PresenceFrame = {
  type: "presence";
  /** Seats currently connected to the room. */
  seats: number[];
};
export type ResyncRequiredFrame = { type: "resync_required"; seq: number };
export type PongFrame = { type: "pong" };
export type ErrorFrame = { type: "error"; code: string; message: string };
export type ServerFrame =
  | HelloFrame
  | EventFrame
  | PresenceFrame
  | ResyncRequiredFrame
  | PongFrame
  | ErrorFrame;

export type RelayFrame = ClientFrame | ServerFrame;

/** What the API hands to a `MatchTransport`: the relay assigns `seq`. */
export interface RelayPublishFrame {
  gameId: GameId;
  matchId: string;
  payload: unknown;
}

/** Body of `POST /v1/publish` (API to relay). */
export type PublishRequest = RelayPublishFrame;

/** Body of `POST /api/games/internal/advance` (relay to API). */
export interface AdvanceRequest {
  gameId: GameId;
  /** What the deadline is about (match, ticket or room). Not the telemetry `SubjectKind`. */
  kind: DeadlineKind;
  subjectId: string;
  version: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validates a decoded client message. Returns `null` for anything off-protocol. */
export function parseClientFrame(value: unknown): ClientFrame | null {
  if (!isRecord(value)) return null;
  if (value.type === "ping") return { type: "ping" };
  if (value.type === "join") {
    const lastSeq = value.lastSeq;
    if (typeof lastSeq === "number" && Number.isSafeInteger(lastSeq) && lastSeq >= 0) {
      return { type: "join", lastSeq };
    }
  }
  return null;
}

/** Validates the relay-to-API advance body. Returns `null` when malformed. */
export function parseAdvanceRequest(value: unknown): AdvanceRequest | null {
  if (!isRecord(value)) return null;
  const { gameId, kind, subjectId, version } = value;
  if (typeof gameId !== "string" || !isValidGameId(gameId)) return null;
  if (kind !== "match" && kind !== "ticket" && kind !== "room") return null;
  if (typeof subjectId !== "string" || subjectId.length === 0) return null;
  if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 0) return null;
  return { gameId, kind, subjectId, version };
}

/** Validates the API-to-relay publish body. Returns `null` when malformed. */
export function parsePublishRequest(value: unknown): PublishRequest | null {
  if (!isRecord(value)) return null;
  const { gameId, matchId, payload } = value;
  if (typeof gameId !== "string" || !isValidGameId(gameId)) return null;
  if (typeof matchId !== "string" || matchId.length === 0) return null;
  if (!("payload" in value)) return null;
  return { gameId, matchId, payload };
}
