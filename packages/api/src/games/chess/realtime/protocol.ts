import type { ChessChatPhrase, ChessColor, ChessEventType, ChessMatchEvent } from "../contracts";
import type { ChessErrorCode } from "../errors";
import type { PublicChessMatchWire } from "../public-event";
import { asObject, type MoveInput, parseChatPhrase, parseId, parseMoveInput } from "../validation";

/// Wire protocol of `GET /api/chess/ws` (JSON text frames, one object each).
/// Documented in `docs-internal/architecture/chess-online.md`. Every frame
/// carries `v` and `t`; clients may add `ref`, which the server echoes on the
/// `ack` or `error` answering that frame.

export const PROTOCOL_VERSION = 1 as const;
/** Largest client frame the server accepts. */
export const MAX_CLIENT_FRAME_BYTES = 4096;
/** Negotiated WebSocket sub-protocol (the token rides in a second `bearer.<jwt>` entry). */
export const WS_SUBPROTOCOL = "chess.v1";
export const WS_BEARER_PREFIX = "bearer.";

/** Close codes (application range). The client reconnects on everything except 4400-4404. */
export const CLOSE = {
  /** The server recycles the connection (function max duration); reconnect at once. */
  recycle: 4000,
  badFrame: 4400,
  unauthorized: 4401,
  notAPlayer: 4403,
  matchNotFound: 4404,
  joinTimeout: 4408,
  rateLimited: 4429,
} as const;

export type RealtimeErrorCode =
  | ChessErrorCode
  | "chess_bad_frame"
  | "chess_join_required"
  | "chess_rate_limited"
  | "chess_realtime_unavailable";

export interface ClientBase {
  v: typeof PROTOCOL_VERSION;
  ref?: string;
}

export type ClientFrame =
  | (ClientBase & { t: "join"; matchId: string; lastSeq: number | null })
  | (ClientBase & { t: "move"; move: MoveInput; matchId?: string })
  | (ClientBase & { t: "resign" })
  | (ClientBase & { t: "abort" })
  | (ClientBase & { t: "draw_offer" })
  | (ClientBase & { t: "draw_accept" })
  | (ClientBase & { t: "draw_decline" })
  | (ClientBase & { t: "rematch_offer" })
  | (ClientBase & { t: "rematch_accept" })
  | (ClientBase & { t: "chat"; phrase: ChessChatPhrase })
  | (ClientBase & { t: "ping"; nonce?: string });

export interface ServerBase {
  v: typeof PROTOCOL_VERSION;
}

export interface SnapshotFrame extends ServerBase {
  t: "snapshot";
  matchId: string;
  seq: number;
  match: PublicChessMatchWire;
  /**
   * `redis`: events from every instance reach this socket. `local`: only events
   * published by this instance do; the server then also tails Postgres every
   * `pollMs`, and a client that cannot open a socket polls
   * `GET /api/games/chess/matches/:id/events?afterSeq=` at that rate.
   */
  fanout: "redis" | "local";
  pollMs: number;
}

export interface EventFrame extends ServerBase {
  t: "event";
  matchId: string;
  seq: number;
  type: ChessEventType;
  actorUid: string | null;
  clientId: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
  /** True for events at or below the snapshot's seq (a reconnect catching up). */
  replay?: true;
}

export interface ClockFrame extends ServerBase {
  t: "clock";
  matchId: string;
  /** Remaining ms of each side as of `turnStartedAt`. */
  whiteMs: number;
  blackMs: number;
  turn: ChessColor;
  running: boolean;
  /** Epoch ms the side to move started its turn (the reference for `whiteMs`/`blackMs`). */
  turnStartedAt: number;
  /** Epoch ms the side to move flags (or the first-move window closes); null when untimed. */
  deadlineAt: number | null;
  /** Epoch ms on the server when the frame was built; interpolate with `serverNow - receivedAt`. */
  serverNow: number;
}

export interface PresenceFrame extends ServerBase {
  t: "presence";
  matchId: string;
  white: boolean;
  black: boolean;
}

export interface ErrorFrame extends ServerBase {
  t: "error";
  ref?: string;
  code: RealtimeErrorCode;
  message: string;
  status: number;
  diagnosticId?: string;
  /** Current state attached to e.g. `chess_stale_seq` and `chess_match_not_active`. */
  match?: PublicChessMatchWire;
}

export interface AckFrame extends ServerBase {
  t: "ack";
  ref?: string;
  /** For `move`: the clientMoveId was already applied. */
  duplicate?: boolean;
  /** For `rematch_accept` / the offer that completed a rematch: the new match to join. */
  matchId?: string;
}

export interface PongFrame extends ServerBase {
  t: "pong";
  nonce?: string;
  serverNow: number;
}

export type ServerFrame =
  | SnapshotFrame
  | EventFrame
  | ClockFrame
  | PresenceFrame
  | ErrorFrame
  | AckFrame
  | PongFrame;

export class FrameError extends Error {
  constructor(
    message: string,
    readonly code: RealtimeErrorCode = "chess_bad_frame",
  ) {
    super(message);
  }
}

export const eventToFrame = (event: ChessMatchEvent, replay: boolean): EventFrame => ({
  v: PROTOCOL_VERSION,
  t: "event",
  matchId: event.matchId,
  seq: event.seq,
  type: event.type,
  actorUid: event.actorUid,
  clientId: event.clientId,
  payload: event.payload,
  createdAt: event.createdAt,
  ...(replay ? { replay: true as const } : {}),
});

const SIMPLE_ACTIONS = [
  "resign",
  "abort",
  "draw_offer",
  "draw_accept",
  "draw_decline",
  "rematch_offer",
  "rematch_accept",
] as const;

/** Parses one client text frame; throws `FrameError` (or a `ChessError` from the shared validators). */
export function parseClientFrame(raw: string): ClientFrame {
  if (raw.length > MAX_CLIENT_FRAME_BYTES) throw new FrameError("Frame too large");
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new FrameError("Frame is not valid JSON");
  }
  let body: Record<string, unknown>;
  try {
    body = asObject(json);
  } catch {
    throw new FrameError("Frame must be a JSON object");
  }
  if (body.v !== PROTOCOL_VERSION) {
    throw new FrameError(`Unsupported protocol version; this server speaks v${PROTOCOL_VERSION}`);
  }
  const type = body.t;
  if (typeof type !== "string") throw new FrameError("Frame has no type");
  const base: ClientBase = { v: PROTOCOL_VERSION };
  if (body.ref !== undefined) {
    if (typeof body.ref !== "string" || body.ref.length > 64) throw new FrameError("Bad ref");
    base.ref = body.ref;
  }

  switch (type) {
    case "join": {
      const matchId = parseId(typeof body.matchId === "string" ? body.matchId : "", "match id");
      let lastSeq: number | null = null;
      if (body.lastSeq !== undefined && body.lastSeq !== null) {
        if (!Number.isInteger(body.lastSeq) || (body.lastSeq as number) < 0) {
          throw new FrameError("lastSeq must be a non-negative integer");
        }
        lastSeq = body.lastSeq as number;
      }
      return { ...base, t: "join", matchId, lastSeq };
    }
    case "move": {
      const matchId =
        typeof body.matchId === "string" ? parseId(body.matchId, "match id") : undefined;
      return { ...base, t: "move", move: parseMoveInput(body), ...(matchId ? { matchId } : {}) };
    }
    case "chat":
      return { ...base, t: "chat", phrase: parseChatPhrase({ phrase: body.phraseId }) };
    case "ping": {
      const nonce = typeof body.nonce === "string" ? body.nonce.slice(0, 64) : undefined;
      return { ...base, t: "ping", ...(nonce ? { nonce } : {}) };
    }
    default: {
      const action = SIMPLE_ACTIONS.find((candidate) => candidate === type);
      if (!action) throw new FrameError(`Unknown frame type ${type.slice(0, 32)}`);
      return { ...base, t: action };
    }
  }
}
