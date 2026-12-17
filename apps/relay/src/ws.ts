import {
  parseClientFrame,
  RELAY_BEARER_PREFIX,
  RELAY_SUBPROTOCOL,
  type RelayTokenClaims,
  type RelayTokenFailure,
  roomKey,
  type ServerFrame,
  verifyRelayToken,
} from "@repo/match-core";
import type { Logger } from "./log";
import type { RoomClient, RoomRegistry } from "./rooms";

/// Protocol v1 on the socket: token check at upgrade, then `join` / `ping` from the client and
/// `hello` / `event` / `presence` / `resync_required` / `pong` / `error` from the server.
/// Everything here is independent of Bun's socket type so the tests can drive it directly.

export const MAX_CLIENT_FRAME_BYTES = 4_096;
const MAX_FRAMES_PER_SECOND = 20;
/** A socket that falls this far behind is closed rather than letting its buffer grow. */
export const MAX_BUFFERED_BYTES = 1_048_576;

/** WebSocket close codes the relay uses. */
export const CLOSE_POLICY_VIOLATION = 1008;
export const CLOSE_TOO_BIG = 1009;
export const CLOSE_SERVICE_RESTART = 1012;
export const CLOSE_TRY_AGAIN_LATER = 1013;
const CLOSE_UNSUPPORTED = 1003;

export type UpgradeResult =
  | { ok: true; claims: RelayTokenClaims }
  | { ok: false; status: 400 | 401; reason: RelayTokenFailure | "missing_subprotocol" };

/**
 * Reads the `Sec-WebSocket-Protocol` offer (`match.v1, bearer.<token>`) and verifies the token.
 * The token is the only credential, so a bad one never reaches the upgrade.
 */
export async function authenticateUpgrade(
  protocolHeader: string | null,
  tokenSecret: string,
  nowMs: number,
): Promise<UpgradeResult> {
  const offered = (protocolHeader ?? "").split(",").map((entry) => entry.trim());
  const tokens = offered.filter((entry) => entry.startsWith(RELAY_BEARER_PREFIX));
  if (!offered.includes(RELAY_SUBPROTOCOL) || tokens.length !== 1) {
    return { ok: false, status: 400, reason: "missing_subprotocol" };
  }
  const token = (tokens[0] as string).slice(RELAY_BEARER_PREFIX.length);
  const verified = await verifyRelayToken(tokenSecret, token, { nowMs });
  if (!verified.ok) return { ok: false, status: 401, reason: verified.reason };
  return { ok: true, claims: verified.claims };
}

/** What a connection needs from the underlying socket. */
export interface SocketPort {
  send(data: string): number | undefined;
  close(code: number, reason: string): void;
  getBufferedAmount(): number;
}

export interface ConnectionOptions {
  id: string;
  claims: RelayTokenClaims;
  socket: SocketPort;
  rooms: RoomRegistry;
  log: Logger;
  maxSocketsPerRoom: number;
  now?: () => number;
}

/** Token bucket: `capacity` frames, refilled at `perSecond`. */
class FrameLimiter {
  private tokens: number;
  private lastMs: number;

  constructor(
    private readonly capacity: number,
    private readonly perSecond: number,
    nowMs: number,
  ) {
    this.tokens = capacity;
    this.lastMs = nowMs;
  }

  take(nowMs: number): boolean {
    this.tokens = Math.min(
      this.capacity,
      this.tokens + ((nowMs - this.lastMs) / 1000) * this.perSecond,
    );
    this.lastMs = nowMs;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

/** One authenticated socket. Its room is fixed by its token. */
export class Connection implements RoomClient {
  readonly id: string;
  readonly seat: number | undefined;
  private readonly claims: RelayTokenClaims;
  private readonly socket: SocketPort;
  private readonly rooms: RoomRegistry;
  private readonly log: Logger;
  private readonly maxSocketsPerRoom: number;
  private readonly now: () => number;
  private readonly limiter: FrameLimiter;
  private readonly key: string;
  private joined = false;
  private closed = false;

  constructor(options: ConnectionOptions) {
    this.id = options.id;
    this.claims = options.claims;
    this.seat = options.claims.seat;
    this.socket = options.socket;
    this.rooms = options.rooms;
    this.log = options.log;
    this.maxSocketsPerRoom = options.maxSocketsPerRoom;
    this.now = options.now ?? Date.now;
    this.limiter = new FrameLimiter(MAX_FRAMES_PER_SECOND, MAX_FRAMES_PER_SECOND, this.now());
    this.key = roomKey(options.claims.gameId, options.claims.matchId);
  }

  get room(): string {
    return this.key;
  }

  send(frame: ServerFrame): void {
    this.sendRaw(JSON.stringify(frame));
  }

  sendRaw(json: string): void {
    if (this.closed) return;
    if (this.socket.getBufferedAmount() > MAX_BUFFERED_BYTES) {
      this.log.warn("socket_slow_consumer", { id: this.id, room: this.key });
      this.close(CLOSE_TRY_AGAIN_LATER, "slow_consumer");
      return;
    }
    this.socket.send(json);
  }

  close(code: number, reason: string): void {
    if (this.closed) return;
    this.closed = true;
    this.rooms.leave(this.key, this);
    this.socket.close(code, reason);
  }

  /** Called by the socket layer after the peer or the network closed the socket. */
  onClosed(): void {
    this.closed = true;
    this.rooms.leave(this.key, this);
  }

  private error(code: string, message: string): void {
    this.send({ type: "error", code, message });
  }

  onMessage(data: string | Uint8Array): void {
    if (this.closed) return;
    if (typeof data !== "string") {
      this.close(CLOSE_UNSUPPORTED, "text_only");
      return;
    }
    if (Buffer.byteLength(data) > MAX_CLIENT_FRAME_BYTES) {
      this.close(CLOSE_TOO_BIG, "frame_too_large");
      return;
    }
    if (!this.limiter.take(this.now())) {
      this.error("rate_limited", "Too many frames");
      this.close(CLOSE_POLICY_VIOLATION, "rate_limited");
      return;
    }
    let decoded: unknown;
    try {
      decoded = JSON.parse(data);
    } catch {
      this.error("bad_frame", "Frame is not valid JSON");
      return;
    }
    const frame = parseClientFrame(decoded);
    if (!frame) {
      this.error("bad_frame", "Unknown or malformed frame");
      return;
    }
    if (frame.type === "ping") {
      this.send({ type: "pong" });
      return;
    }
    if (this.joined) {
      this.error("already_joined", "Socket already joined its room");
      return;
    }
    if (this.rooms.size(this.key) >= this.maxSocketsPerRoom) {
      this.error("room_full", "Too many sockets in this room");
      this.close(CLOSE_TRY_AGAIN_LATER, "room_full");
      return;
    }
    this.joined = true;
    this.rooms.join(this.key, this, frame.lastSeq);
  }
}
