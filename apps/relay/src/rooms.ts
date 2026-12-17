import {
  type EventFrame,
  type GameId,
  RELAY_PROTOCOL_VERSION,
  RELAY_RING_BUFFER_SIZE,
  roomKey,
  type ServerFrame,
} from "@repo/match-core";

/// Room registry: one room per match (`<gameId>:<matchId>`). Holds the sockets of the room and a
/// ring buffer of its last frames so a reconnecting client can resume. No game state lives here:
/// payloads are opaque and the relay keeps nothing across a restart. Postgres, through the API's
/// HTTP snapshot, is the source of truth.

/** A connected socket as the registry sees it. The WebSocket layer implements it. */
export interface RoomClient {
  readonly id: string;
  /** Seat the token names; absent for a spectator. */
  readonly seat?: number | undefined;
  send(frame: ServerFrame): void;
  /** Sends an already serialized frame (events are serialized once for every socket of a room). */
  sendRaw(json: string): void;
}

export interface RoomRegistryOptions {
  /** Frames kept per room. */
  ringSize?: number;
  /**
   * First sequence number minus one for a new room. The production relay uses its boot time in
   * milliseconds, so a restarted relay hands out sequence numbers above any the old process used:
   * a client that resumes with a pre-restart `lastSeq` then lands below the new buffer and gets
   * `resync_required` instead of silently replaying different events under the same numbers.
   * Tests use 0.
   */
  seqBase?: number;
  now?: () => number;
  /** A room with no sockets and no activity for this long is dropped. */
  idleEvictMs?: number;
  /** Cap on serialized bytes held in ring buffers; clientless rooms are evicted past it. */
  maxBufferedBytes?: number;
  onEvict?: (key: string, reason: "idle" | "memory") => void;
}

interface BufferedFrame {
  seq: number;
  json: string;
}

class Room {
  seq: number;
  ring: BufferedFrame[] = [];
  bytes = 0;
  readonly clients = new Set<RoomClient>();
  lastActivityMs: number;

  constructor(
    readonly key: string,
    startSeq: number,
    nowMs: number,
  ) {
    this.seq = startSeq;
    this.lastActivityMs = nowMs;
  }
}

export interface PublishOutcome {
  seq: number;
  delivered: number;
}

export interface RoomStats {
  rooms: number;
  sockets: number;
  bufferedBytes: number;
}

const DEFAULT_IDLE_EVICT_MS = 15 * 60_000;
const DEFAULT_MAX_BUFFERED_BYTES = 64 * 1024 * 1024;

export class RoomRegistry {
  private readonly rooms = new Map<string, Room>();
  private readonly ringSize: number;
  private readonly seqBase: number;
  private readonly now: () => number;
  private readonly idleEvictMs: number;
  private readonly maxBufferedBytes: number;
  private readonly onEvict: (key: string, reason: "idle" | "memory") => void;
  private bufferedBytes = 0;
  /**
   * The highest sequence number any room has handed out. A room that is evicted (idle, or for
   * memory while its sockets were away for a moment) and later recreated starts here, not at
   * `seqBase`: otherwise the new room would reuse numbers a returning client already holds and
   * `join` would replay the wrong frames instead of asking for a resync.
   */
  private highWater: number;

  constructor(options: RoomRegistryOptions = {}) {
    this.ringSize = options.ringSize ?? RELAY_RING_BUFFER_SIZE;
    this.seqBase = options.seqBase ?? 0;
    this.highWater = this.seqBase;
    this.now = options.now ?? Date.now;
    this.idleEvictMs = options.idleEvictMs ?? DEFAULT_IDLE_EVICT_MS;
    this.maxBufferedBytes = options.maxBufferedBytes ?? DEFAULT_MAX_BUFFERED_BYTES;
    this.onEvict = options.onEvict ?? (() => {});
  }

  private room(key: string): Room {
    let room = this.rooms.get(key);
    if (!room) {
      room = new Room(key, this.highWater, this.now());
      this.rooms.set(key, room);
    }
    return room;
  }

  /** Assigns the next sequence number, buffers the frame and fans it out to the room's sockets. */
  publish(gameId: GameId, matchId: string, payload: unknown): PublishOutcome {
    const room = this.room(roomKey(gameId, matchId));
    room.seq += 1;
    if (room.seq > this.highWater) this.highWater = room.seq;
    const frame: EventFrame = { type: "event", seq: room.seq, payload };
    const json = JSON.stringify(frame);
    room.ring.push({ seq: room.seq, json });
    room.bytes += json.length;
    this.bufferedBytes += json.length;
    while (room.ring.length > this.ringSize) {
      const dropped = room.ring.shift();
      if (dropped) {
        room.bytes -= dropped.json.length;
        this.bufferedBytes -= dropped.json.length;
      }
    }
    room.lastActivityMs = this.now();
    let delivered = 0;
    for (const client of room.clients) {
      client.sendRaw(json);
      delivered += 1;
    }
    this.enforceMemoryBudget(room);
    return { seq: room.seq, delivered };
  }

  /**
   * Adds `client` to the room and brings it up to date: `hello`, then either the buffered frames
   * after `lastSeq` or `resync_required`, then presence. `lastSeq` 0 means "no history, live only":
   * the client loads the HTTP snapshot after `hello`.
   */
  join(key: string, client: RoomClient, lastSeq: number): void {
    const room = this.room(key);
    room.clients.add(client);
    room.lastActivityMs = this.now();
    client.send({ type: "hello", protocol: RELAY_PROTOCOL_VERSION, room: key, seq: room.seq });
    if (lastSeq !== 0 && lastSeq !== room.seq) {
      const oldest = room.ring[0]?.seq ?? room.seq + 1;
      if (lastSeq > room.seq || lastSeq < oldest - 1) {
        client.send({ type: "resync_required", seq: room.seq });
      } else {
        for (const buffered of room.ring) {
          if (buffered.seq > lastSeq) client.sendRaw(buffered.json);
        }
      }
    }
    // Presence names only the caller's own seat. The relay cannot tell a bot seat from a human
    // one, and a bot seat never has a socket, so a list of the connected seats would show which
    // opponent is a bot (bot-policy.md, "Wire and privacy"). Opponent presence returns when the
    // API publishes it for every seat, bot seats included.
    client.send({ type: "presence", seats: client.seat === undefined ? [] : [client.seat] });
  }

  /** Removes `client`. Safe to call for a client that never joined. */
  leave(key: string, client: RoomClient): void {
    const room = this.rooms.get(key);
    if (!room?.clients.delete(client)) return;
    room.lastActivityMs = this.now();
  }

  size(key: string): number {
    return this.rooms.get(key)?.clients.size ?? 0;
  }

  /** Drops rooms nobody is connected to and nothing has touched for `idleEvictMs`. */
  sweep(): number {
    const cutoff = this.now() - this.idleEvictMs;
    let evicted = 0;
    for (const [key, room] of Array.from(this.rooms)) {
      if (room.clients.size === 0 && room.lastActivityMs <= cutoff) {
        this.remove(key, room, "idle");
        evicted += 1;
      }
    }
    return evicted;
  }

  stats(): RoomStats {
    let sockets = 0;
    for (const room of this.rooms.values()) sockets += room.clients.size;
    return { rooms: this.rooms.size, sockets, bufferedBytes: this.bufferedBytes };
  }

  private remove(key: string, room: Room, reason: "idle" | "memory"): void {
    this.rooms.delete(key);
    this.bufferedBytes -= room.bytes;
    this.onEvict(key, reason);
  }

  /** Past the byte budget, drop the least recently active rooms that nobody is connected to. */
  private enforceMemoryBudget(keep: Room): void {
    if (this.bufferedBytes <= this.maxBufferedBytes) return;
    const candidates = Array.from(this.rooms.values())
      .filter((room) => room !== keep && room.clients.size === 0)
      .sort((a, b) => a.lastActivityMs - b.lastActivityMs);
    for (const room of candidates) {
      if (this.bufferedBytes <= this.maxBufferedBytes) return;
      this.remove(room.key, room, "memory");
    }
  }
}
