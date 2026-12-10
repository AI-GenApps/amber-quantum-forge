import type { ChessMatchEvent, ChessMatchWire } from "../contracts";
import type { ChessService } from "../service";
import { type BusMessage, type FanoutBus, PRESENCE_HEARTBEAT_MS } from "./bus";
import { ClockTracker } from "./clock-tracker";
import { PROTOCOL_VERSION, type PresenceFrame } from "./protocol";
import type { ChessSocketSession } from "./session";

export type RealtimeLog = (event: string, details: Record<string, unknown>) => void;

export interface RealtimeHubOptions {
  /** Resolved lazily: the HTTP-only function never needs the service to publish. */
  getService: () => ChessService;
  bus: FanoutBus;
  now?: () => number;
  log?: RealtimeLog;
  heartbeatMs?: number;
  /** How often a channel tails Postgres for events it did not see (3 s without Redis, 15 s with it). */
  tailMs?: number;
  /** Connection lifetime before the server recycles the socket (function max duration minus margin). */
  lifetimeMs?: number;
  /** Time after a deadline before the server asks Postgres to apply the timeout. */
  deadlineSlackMs?: number;
}

/** Postgres tail interval: the only cross-instance path without Redis, a safety net with it. */
export const DEFAULT_TAIL_MS = 3_000;
export const REDIS_TAIL_MS = 15_000;
export const DEFAULT_LIFETIME_MS = 770_000;
const MAX_TIMER_MS = 2 ** 31 - 1;

/** One match on this instance: its sockets, bus subscription and server-side timers. */
class Channel {
  readonly sessions = new Set<ChessSocketSession>();
  unsubscribe: (() => void) | null = null;
  subscribing: Promise<void> | null = null;
  tracker: ClockTracker | null = null;
  participants: { white: string; black: string } | null = null;
  lastPresence = "";
  deadlineTimer: ReturnType<typeof setTimeout> | null = null;
  tailTimer: ReturnType<typeof setInterval> | null = null;

  constructor(readonly matchId: string) {}
}

/**
 * Per-instance realtime state. `deliverLocal` hands events to this instance's
 * sockets; the publisher calls it first and then pushes to the bus, and bus
 * messages from other instances come back in through the same method.
 */
export class ChessRealtimeHub {
  readonly bus: FanoutBus;
  readonly now: () => number;
  readonly log: RealtimeLog;
  readonly lifetimeMs: number;
  readonly tailMs: number;
  private readonly getService: () => ChessService;
  private readonly heartbeatMs: number;
  private readonly deadlineSlackMs: number;
  private readonly channels = new Map<string, Channel>();
  /** matchId -> uid -> local socket count (presence is ref-counted per uid). */
  private readonly presenceRefs = new Map<string, Map<string, number>>();
  private heartbeat: ReturnType<typeof setInterval> | null = null;

  constructor(options: RealtimeHubOptions) {
    this.getService = options.getService;
    this.bus = options.bus;
    this.now = options.now ?? (() => Date.now());
    this.log = options.log ?? defaultLog;
    this.heartbeatMs = options.heartbeatMs ?? PRESENCE_HEARTBEAT_MS;
    this.tailMs =
      options.tailMs ?? (options.bus.kind === "redis" ? REDIS_TAIL_MS : DEFAULT_TAIL_MS);
    this.lifetimeMs = options.lifetimeMs ?? DEFAULT_LIFETIME_MS;
    this.deadlineSlackMs = options.deadlineSlackMs ?? 100;
    this.bus.onRecover(() => {
      for (const channel of Array.from(this.channels.values())) void this.tail(channel);
    });
  }

  get service(): ChessService {
    return this.getService();
  }

  get socketCount(): number {
    let total = 0;
    for (const channel of Array.from(this.channels.values())) total += channel.sessions.size;
    return total;
  }

  // ---- delivery ------------------------------------------------------------

  /** Delivers events to this instance's sockets of the match. Never throws. */
  deliverLocal(matchId: string, events: readonly ChessMatchEvent[]): void {
    const channel = this.channels.get(matchId);
    if (!channel) return;
    for (const event of events) channel.tracker?.apply(event);
    this.scheduleDeadline(channel);
    for (const session of Array.from(channel.sessions)) {
      try {
        session.onLive(events);
      } catch (error) {
        this.log("chess_deliver_failed", { matchId, message: errorMessage(error) });
      }
    }
  }

  private onBusMessage(channel: Channel, message: BusMessage): void {
    if (message.kind === "events") this.deliverLocal(channel.matchId, message.events);
    else void this.refreshPresence(channel);
  }

  // ---- membership ------------------------------------------------------------

  /** Registers `session` on the match's channel and makes sure the bus feeds it. Resolves once nothing can be missed. */
  async attach(matchId: string, session: ChessSocketSession): Promise<void> {
    let channel = this.channels.get(matchId);
    if (!channel) {
      channel = new Channel(matchId);
      this.channels.set(matchId, channel);
    }
    channel.sessions.add(session);
    this.ensureHeartbeat();
    if (!channel.subscribing) {
      const created = channel;
      channel.subscribing = this.bus
        .subscribe(matchId, (message) => this.onBusMessage(created, message))
        .then((unsubscribe) => {
          created.unsubscribe = unsubscribe;
          this.startTail(created);
        });
    }
    try {
      await channel.subscribing;
    } catch (error) {
      channel.subscribing = null;
      this.detach(matchId, session);
      throw error;
    }
  }

  /** Called with each joining session's snapshot: seeds the channel's clock and participants. */
  observeSnapshot(matchId: string, match: ChessMatchWire): void {
    const channel = this.channels.get(matchId);
    if (!channel) return;
    channel.participants = { white: match.white.uid, black: match.black.uid };
    if (!channel.tracker || channel.tracker.seq <= match.seq) {
      channel.tracker = ClockTracker.fromWire(match);
    }
    this.scheduleDeadline(channel);
  }

  detach(matchId: string, session: ChessSocketSession): void {
    const channel = this.channels.get(matchId);
    if (!channel) return;
    channel.sessions.delete(session);
    if (channel.sessions.size > 0) return;
    channel.unsubscribe?.();
    if (channel.deadlineTimer) clearTimeout(channel.deadlineTimer);
    if (channel.tailTimer) clearInterval(channel.tailTimer);
    this.channels.delete(matchId);
    if (this.channels.size === 0 && this.heartbeat) {
      clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
  }

  // ---- presence --------------------------------------------------------------

  /** Counts a live socket of `uid` on the match; true when it is the first one on this instance. */
  async enterPresence(matchId: string, uid: string): Promise<void> {
    const room = this.presenceRefs.get(matchId) ?? new Map<string, number>();
    this.presenceRefs.set(matchId, room);
    const count = room.get(uid) ?? 0;
    room.set(uid, count + 1);
    if (count === 0) await this.bus.presence.touch(matchId, [uid], this.now());
    await this.announcePresence(matchId);
  }

  async leavePresence(matchId: string, uid: string): Promise<void> {
    const room = this.presenceRefs.get(matchId);
    const count = room?.get(uid) ?? 0;
    if (!room || count === 0) return;
    if (count > 1) {
      room.set(uid, count - 1);
      return;
    }
    room.delete(uid);
    if (room.size === 0) this.presenceRefs.delete(matchId);
    await this.bus.presence.remove(matchId, uid);
    await this.announcePresence(matchId);
  }

  /** Tells every instance (and this one's sockets) that presence of the match changed. */
  private async announcePresence(matchId: string): Promise<void> {
    const channel = this.channels.get(matchId);
    if (channel) await this.refreshPresence(channel, true);
    await this.bus.publish(matchId, { kind: "presence" }).catch((error) => {
      this.log("chess_presence_publish_failed", { matchId, message: errorMessage(error) });
    });
  }

  /** Recomputes presence and sends a frame to the local sockets when it changed (or `force`). */
  async refreshPresence(channel: Channel, force = false): Promise<void> {
    if (!channel.participants) return;
    try {
      const online = await this.bus.presence.online(channel.matchId, this.now());
      const frame: PresenceFrame = {
        v: PROTOCOL_VERSION,
        t: "presence",
        matchId: channel.matchId,
        white: online.has(channel.participants.white),
        black: online.has(channel.participants.black),
      };
      const signature = `${frame.white ? 1 : 0}${frame.black ? 1 : 0}`;
      if (!force && signature === channel.lastPresence) return;
      channel.lastPresence = signature;
      for (const session of Array.from(channel.sessions)) session.sendPresence(frame);
    } catch (error) {
      this.log("chess_presence_failed", { matchId: channel.matchId, message: errorMessage(error) });
    }
  }

  private ensureHeartbeat(): void {
    if (this.heartbeat) return;
    this.heartbeat = setInterval(() => void this.beat(), this.heartbeatMs);
    this.heartbeat.unref?.();
  }

  /** Refreshes this instance's presence entries and notices peers that went stale. */
  private async beat(): Promise<void> {
    const now = this.now();
    for (const [matchId, room] of Array.from(this.presenceRefs)) {
      await this.bus.presence.touch(matchId, Array.from(room.keys()), now).catch((error) => {
        this.log("chess_heartbeat_failed", { matchId, message: errorMessage(error) });
      });
    }
    for (const channel of Array.from(this.channels.values())) await this.refreshPresence(channel);
  }

  // ---- server-side timers ----------------------------------------------------

  /**
   * Nobody may act when a clock runs out, so the instance holding the sockets
   * asks the service to apply the timeout at the deadline; the resulting
   * `ended` event is published like any other. Instances race harmlessly: the
   * match row lock serialises them and the loser sees a finished match.
   */
  private scheduleDeadline(channel: Channel): void {
    if (channel.deadlineTimer) {
      clearTimeout(channel.deadlineTimer);
      channel.deadlineTimer = null;
    }
    const deadline = channel.tracker?.deadlineAt();
    if (deadline === null || deadline === undefined) return;
    const wait = Math.min(Math.max(deadline - this.now(), 0) + this.deadlineSlackMs, MAX_TIMER_MS);
    channel.deadlineTimer = setTimeout(() => void this.fireDeadline(channel), wait);
    channel.deadlineTimer.unref?.();
  }

  private async fireDeadline(channel: Channel): Promise<void> {
    channel.deadlineTimer = null;
    const session = channel.sessions.values().next().value as ChessSocketSession | undefined;
    if (!session) return;
    try {
      const match = await this.service.getMatch(session.uid, channel.matchId);
      this.observeSnapshot(channel.matchId, match);
      // Still active after the timeout check: retry shortly rather than spin.
      if (match.status === "active" && !channel.deadlineTimer) {
        channel.deadlineTimer = setTimeout(() => this.scheduleDeadline(channel), 2_000);
        channel.deadlineTimer.unref?.();
      }
    } catch (error) {
      this.log("chess_deadline_failed", { matchId: channel.matchId, message: errorMessage(error) });
    }
  }

  /**
   * Without Redis other instances' events only reach us through Postgres; with
   * it, the tail catches whatever Redis dropped (restart, trimmed stream).
   */
  private startTail(channel: Channel): void {
    if (channel.tailTimer) return;
    channel.tailTimer = setInterval(() => void this.tail(channel), this.tailMs);
    channel.tailTimer.unref?.();
  }

  private async tail(channel: Channel): Promise<void> {
    const session = channel.sessions.values().next().value as ChessSocketSession | undefined;
    const after = channel.tracker?.seq;
    if (!session || after === undefined) return;
    try {
      const events = await this.service.getEvents(session.uid, channel.matchId, after, 200);
      if (events.length > 0) this.deliverLocal(channel.matchId, events);
    } catch (error) {
      this.log("chess_tail_failed", { matchId: channel.matchId, message: errorMessage(error) });
    }
  }

  async close(): Promise<void> {
    for (const channel of Array.from(this.channels.values())) {
      for (const session of Array.from(channel.sessions))
        session.close(CLOSE_GOING_AWAY, "shutdown");
    }
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    await this.bus.close();
  }
}

const CLOSE_GOING_AWAY = 1001;

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const defaultLog: RealtimeLog = (event, details) => {
  console.error(JSON.stringify({ event, ...details }));
};
