import type { ChessMatchEvent } from "../contracts";

/// Cross-instance fan-out and presence. `RedisFanoutBus` (redis-bus.ts) is the
/// production implementation; `InProcessBus` is the single-instance fallback
/// used when `REDIS_URL` is not set.

export type BusMessage = { kind: "events"; events: ChessMatchEvent[] } | { kind: "presence" };

export type BusHandler = (message: BusMessage) => void;

/** Who is connected to a match, shared across instances. Members are `(instanceId, uid)` pairs. */
export interface PresenceBackend {
  /** Marks `uids` present on this instance (also the heartbeat). */
  touch(matchId: string, uids: readonly string[], nowMs: number): Promise<void>;
  remove(matchId: string, uid: string): Promise<void>;
  /** Uids with a live (non-stale) member on any instance. */
  online(matchId: string, nowMs: number): Promise<Set<string>>;
}

export interface FanoutBus {
  /** `redis`: events published anywhere reach every instance. `local`: this process only. */
  readonly kind: "redis" | "local";
  readonly instanceId: string;
  readonly presence: PresenceBackend;
  /**
   * Publishes to the OTHER instances (the caller already delivered locally).
   * Rejects on failure; the service logs and swallows it.
   */
  publish(matchId: string, message: BusMessage): Promise<void>;
  /**
   * Starts receiving other instances' messages for `matchId`. Resolves once the
   * read cursor is seeded, i.e. nothing published after this point can be missed.
   */
  subscribe(matchId: string, handler: BusHandler): Promise<() => void>;
  /** Called after the bus recovered from an outage; callers resync from Postgres. */
  onRecover(handler: () => void): void;
  close(): Promise<void>;
}

export const PRESENCE_STALE_MS = 30_000;
export const PRESENCE_HEARTBEAT_MS = 5_000;

export const presenceMember = (instanceId: string, uid: string): string => `${instanceId}:${uid}`;
export const uidOfMember = (member: string): string => member.slice(member.indexOf(":") + 1);

/** Presence kept in this process (no Redis, and the fake-Redis tests' reference behaviour). */
export class InMemoryPresenceBackend implements PresenceBackend {
  private readonly rooms = new Map<string, Map<string, number>>();

  constructor(
    private readonly instanceId: string,
    private readonly staleMs = PRESENCE_STALE_MS,
  ) {}

  async touch(matchId: string, uids: readonly string[], nowMs: number): Promise<void> {
    const room = this.rooms.get(matchId) ?? new Map<string, number>();
    this.rooms.set(matchId, room);
    for (const uid of uids) room.set(presenceMember(this.instanceId, uid), nowMs);
  }

  async remove(matchId: string, uid: string): Promise<void> {
    const room = this.rooms.get(matchId);
    room?.delete(presenceMember(this.instanceId, uid));
    if (room?.size === 0) this.rooms.delete(matchId);
  }

  async online(matchId: string, nowMs: number): Promise<Set<string>> {
    const out = new Set<string>();
    for (const [member, at] of Array.from(this.rooms.get(matchId) ?? [])) {
      if (nowMs - at <= this.staleMs) out.add(uidOfMember(member));
    }
    return out;
  }
}

/** Single-instance bus: nothing to fan out to, presence stays in memory. */
export class InProcessBus implements FanoutBus {
  readonly kind = "local" as const;
  readonly presence: PresenceBackend;

  constructor(readonly instanceId: string) {
    this.presence = new InMemoryPresenceBackend(instanceId);
  }

  async publish(): Promise<void> {}

  async subscribe(): Promise<() => void> {
    return () => {};
  }

  onRecover(): void {}

  async close(): Promise<void> {}
}
