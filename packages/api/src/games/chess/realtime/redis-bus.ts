import {
  type BusHandler,
  type BusMessage,
  type FanoutBus,
  PRESENCE_STALE_MS,
  type PresenceBackend,
  presenceMember,
  uidOfMember,
} from "./bus";
import type { RedisPort } from "./redis-port";

export const STREAM_MAXLEN = 200;
const STREAM_TTL_SECONDS = 6 * 60 * 60;
const PRESENCE_TTL_SECONDS = 120;
const COMMAND_TIMEOUT_MS = 1_500;
/** Longest an idle XREAD parks before the loop rebuilds its stream list. */
const DEFAULT_BLOCK_MS = 5_000;
/** Zero cursor: reads every entry the stream holds (only used for streams this instance just created). */
const START_CURSOR = "0-0";

export const streamKey = (matchId: string): string => `chess:match:${matchId}`;
export const presenceKey = (matchId: string): string => `presence:chess:${matchId}`;
export const wakeKey = (instanceId: string): string => `chess:wake:${instanceId}`;

const withTimeout = <T>(promise: Promise<T>, label: string): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`redis ${label} timed out after ${COMMAND_TIMEOUT_MS}ms`)),
      COMMAND_TIMEOUT_MS,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

/** Presence in the sorted set `presence:chess:<matchId>`: member `instanceId:uid`, score = last heartbeat ms. */
export class RedisPresenceBackend implements PresenceBackend {
  constructor(
    private readonly redis: RedisPort,
    private readonly instanceId: string,
    private readonly staleMs = PRESENCE_STALE_MS,
  ) {}

  async touch(matchId: string, uids: readonly string[], nowMs: number): Promise<void> {
    if (uids.length === 0) return;
    const key = presenceKey(matchId);
    await withTimeout(
      this.redis.zAdd(
        key,
        uids.map((uid) => ({ member: presenceMember(this.instanceId, uid), score: nowMs })),
      ),
      "zadd",
    );
    await withTimeout(this.redis.expire(key, PRESENCE_TTL_SECONDS), "expire");
  }

  async remove(matchId: string, uid: string): Promise<void> {
    await withTimeout(
      this.redis.zRem(presenceKey(matchId), presenceMember(this.instanceId, uid)),
      "zrem",
    );
  }

  async online(matchId: string, nowMs: number): Promise<Set<string>> {
    const key = presenceKey(matchId);
    const members = await withTimeout(
      this.redis.zRangeByScore(key, nowMs - this.staleMs, "+inf"),
      "zrangebyscore",
    );
    // Drop members whose instance died without cleaning up; best effort.
    void this.redis.zRemRangeByScore(key, "-inf", nowMs - this.staleMs - 1).catch(() => {});
    return new Set(members.map(uidOfMember));
  }
}

interface Subscription {
  handlers: Set<BusHandler>;
  /** Id of the last entry read; null until the seed `XREVRANGE` answered. */
  cursor: string | null;
  ready: Promise<void>;
}

export interface RedisFanoutBusOptions {
  instanceId: string;
  /** Short commands (XADD, XREVRANGE, ZADD, ...). */
  command: RedisPort;
  /** The duplicated connection that parks in `XREAD BLOCK`; never used for anything else. */
  blocking: RedisPort;
  blockMs?: number;
  log?: (event: string, details: Record<string, unknown>) => void;
}

/**
 * Redis Streams fan-out. One stream per match (`chess:match:<id>`, capped with
 * `MAXLEN ~ 200`); every entry carries `origin=<instanceId>` so the publishing
 * instance, which already delivered locally, skips its own entries. Each
 * instance runs ONE blocking `XREAD` over every match it has a socket for, on
 * the duplicated connection. A per-instance wake stream interrupts the block
 * when the set of watched matches changes.
 */
export class RedisFanoutBus implements FanoutBus {
  readonly kind = "redis" as const;
  readonly instanceId: string;
  readonly presence: PresenceBackend;
  private readonly command: RedisPort;
  private readonly blocking: RedisPort;
  private readonly blockMs: number;
  private readonly log: (event: string, details: Record<string, unknown>) => void;
  private readonly subscriptions = new Map<string, Subscription>();
  private readonly recoverHandlers: Array<() => void> = [];
  private wakeCursor = START_CURSOR;
  private looping = false;
  private closed = false;

  constructor(options: RedisFanoutBusOptions) {
    this.instanceId = options.instanceId;
    this.command = options.command;
    this.blocking = options.blocking;
    this.blockMs = options.blockMs ?? DEFAULT_BLOCK_MS;
    this.log = options.log ?? (() => {});
    this.presence = new RedisPresenceBackend(options.command, options.instanceId);
  }

  async publish(matchId: string, message: BusMessage): Promise<void> {
    const key = streamKey(matchId);
    const fields: Record<string, string> = {
      origin: this.instanceId,
      kind: message.kind,
      data: message.kind === "events" ? JSON.stringify(message.events) : "",
    };
    try {
      await withTimeout(this.command.xAdd(key, fields, STREAM_MAXLEN), "xadd");
    } catch {
      // A reused serverless connection may have gone stale; one retry on a fresh attempt.
      await new Promise((resolve) => setTimeout(resolve, 100));
      await withTimeout(this.command.xAdd(key, fields, STREAM_MAXLEN), "xadd retry");
    }
    // An idle match's stream disappears on its own; refreshed on every publish.
    await withTimeout(this.command.expire(key, STREAM_TTL_SECONDS), "expire");
  }

  async subscribe(matchId: string, handler: BusHandler): Promise<() => void> {
    let subscription = this.subscriptions.get(matchId);
    if (!subscription) {
      const created: Subscription = {
        handlers: new Set(),
        cursor: null,
        ready: Promise.resolve(),
      };
      // Seed with the newest entry so only entries published after this point are read;
      // anything older is replayed from Postgres by the session.
      created.ready = withTimeout(this.command.xLastId(streamKey(matchId)), "xrevrange").then(
        (last) => {
          created.cursor = last ?? START_CURSOR;
        },
      );
      subscription = created;
      this.subscriptions.set(matchId, subscription);
    }
    subscription.handlers.add(handler);
    const current = subscription;
    try {
      await current.ready;
    } catch (error) {
      this.release(matchId, handler);
      throw error;
    }
    this.ensureLoop();
    await this.wake();
    return () => this.release(matchId, handler);
  }

  onRecover(handler: () => void): void {
    this.recoverHandlers.push(handler);
  }

  async close(): Promise<void> {
    this.closed = true;
    this.subscriptions.clear();
    await this.wake().catch(() => {});
    await Promise.allSettled([this.command.disconnect(), this.blocking.disconnect()]);
  }

  private release(matchId: string, handler: BusHandler): void {
    const subscription = this.subscriptions.get(matchId);
    if (!subscription) return;
    subscription.handlers.delete(handler);
    if (subscription.handlers.size === 0) this.subscriptions.delete(matchId);
  }

  /** Makes the parked XREAD return so it re-reads the current stream list. */
  private async wake(): Promise<void> {
    const key = wakeKey(this.instanceId);
    await withTimeout(this.command.xAdd(key, { wake: "1" }, 1), "xadd wake");
    await withTimeout(this.command.expire(key, 60), "expire wake");
  }

  private ensureLoop(): void {
    if (this.looping || this.closed) return;
    this.looping = true;
    void this.loop();
  }

  private async loop(): Promise<void> {
    let failures = 0;
    try {
      while (!this.closed && this.subscriptions.size > 0) {
        const streams = [{ key: wakeKey(this.instanceId), id: this.wakeCursor }];
        for (const [matchId, subscription] of Array.from(this.subscriptions)) {
          if (subscription.cursor !== null) {
            streams.push({ key: streamKey(matchId), id: subscription.cursor });
          }
        }
        try {
          const reply = await this.blocking.xReadBlock(streams, this.blockMs, 100);
          if (failures > 0) {
            failures = 0;
            this.log("chess_redis_recovered", {});
            for (const handler of this.recoverHandlers) handler();
          }
          if (reply) this.dispatch(reply);
        } catch (error) {
          failures += 1;
          this.log("chess_redis_read_failed", {
            message: error instanceof Error ? error.message : String(error),
            failures,
          });
          await new Promise((resolve) => setTimeout(resolve, Math.min(250 * 2 ** failures, 5_000)));
        }
      }
    } finally {
      this.looping = false;
    }
  }

  private dispatch(
    reply: Array<{ key: string; entries: Array<{ id: string; fields: Record<string, string> }> }>,
  ): void {
    for (const stream of reply) {
      if (stream.key === wakeKey(this.instanceId)) {
        const last = stream.entries[stream.entries.length - 1];
        if (last) this.wakeCursor = last.id;
        continue;
      }
      const matchId = stream.key.slice("chess:match:".length);
      const subscription = this.subscriptions.get(matchId);
      if (!subscription) continue;
      for (const entry of stream.entries) {
        // A stale reply (the subscription was recreated meanwhile) must not rewind the cursor.
        if (subscription.cursor !== null && !streamIdAfter(entry.id, subscription.cursor)) continue;
        subscription.cursor = entry.id;
        if (entry.fields.origin === this.instanceId) continue;
        const message = parseEntry(entry.fields);
        if (!message) continue;
        for (const handler of Array.from(subscription.handlers)) {
          try {
            handler(message);
          } catch (error) {
            this.log("chess_redis_handler_failed", {
              message: error instanceof Error ? error.message : String(error),
            });
          }
        }
      }
    }
  }
}

/** True when stream id `a` (`<ms>-<seq>`) sorts after `b`. */
export function streamIdAfter(a: string, b: string): boolean {
  const [aMs = 0, aSeq = 0] = a.split("-").map(Number);
  const [bMs = 0, bSeq = 0] = b.split("-").map(Number);
  return aMs !== bMs ? aMs > bMs : aSeq > bSeq;
}

function parseEntry(fields: Record<string, string>): BusMessage | null {
  if (fields.kind === "presence") return { kind: "presence" };
  if (fields.kind !== "events") return null;
  try {
    const events = JSON.parse(fields.data ?? "[]");
    return Array.isArray(events) ? { kind: "events", events } : null;
  } catch {
    return null;
  }
}
