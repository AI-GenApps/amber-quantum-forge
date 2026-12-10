import { streamIdAfter } from "./redis-bus";
import type { RedisPort, StreamReply } from "./redis-port";

/**
 * In-memory stand-in for a Redis server (streams + sorted sets + expiry
 * ignored). `connect()` hands out ports that share one dataset, so two buses
 * on two ports behave like two instances on one Redis. Test support only.
 */
export class FakeRedisServer {
  private readonly streams = new Map<
    string,
    Array<{ id: string; fields: Record<string, string> }>
  >();
  private readonly zsets = new Map<string, Map<string, number>>();
  private readonly waiters = new Set<() => void>();
  private counter = 0;
  /** Commands issued, for assertions (`XADD`, `XREAD`, ...). */
  readonly log: string[] = [];
  /** While true every command on a port rejects (simulated outage). */
  down = false;

  connect(): RedisPort {
    return new FakeRedisPort(this);
  }

  /** @internal */
  add(key: string, fields: Record<string, string>, maxLen: number): string {
    const entries = this.streams.get(key) ?? [];
    this.streams.set(key, entries);
    const id = `${Date.now()}-${this.counter++}`;
    entries.push({ id, fields });
    // `MAXLEN ~` may trim lazily; the fake trims exactly.
    while (entries.length > maxLen) entries.shift();
    for (const wake of Array.from(this.waiters)) wake();
    return id;
  }

  /** @internal */
  entries(key: string) {
    return this.streams.get(key) ?? [];
  }

  /** @internal */
  zset(key: string): Map<string, number> {
    const set = this.zsets.get(key) ?? new Map<string, number>();
    this.zsets.set(key, set);
    return set;
  }

  /** @internal */
  waitForEntry(timeoutMs: number): Promise<void> {
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.waiters.delete(done);
        resolve();
      };
      const timer = setTimeout(done, timeoutMs);
      this.waiters.add(done);
    });
  }

  streamLength(key: string): number {
    return this.entries(key).length;
  }
}

const bound = (value: number | string, fallback: number): number =>
  value === "+inf"
    ? Number.POSITIVE_INFINITY
    : value === "-inf"
      ? Number.NEGATIVE_INFINITY
      : Number(value) || fallback;

class FakeRedisPort implements RedisPort {
  constructor(private readonly server: FakeRedisServer) {}

  private guard(command: string): void {
    this.server.log.push(command);
    if (this.server.down) throw new Error("fake redis is down");
  }

  async xAdd(key: string, fields: Record<string, string>, maxLen: number): Promise<string> {
    this.guard("XADD");
    return this.server.add(key, fields, maxLen);
  }

  async xLastId(key: string): Promise<string | null> {
    this.guard("XREVRANGE");
    const entries = this.server.entries(key);
    return entries[entries.length - 1]?.id ?? null;
  }

  async xReadBlock(
    streams: ReadonlyArray<{ key: string; id: string }>,
    blockMs: number,
    count: number,
  ): Promise<StreamReply[] | null> {
    this.guard("XREAD");
    const collect = (): StreamReply[] =>
      streams
        .map(({ key, id }) => ({
          key,
          entries: this.server
            .entries(key)
            .filter((entry) => streamIdAfter(entry.id, id))
            .slice(0, count),
        }))
        .filter((reply) => reply.entries.length > 0);
    let found = collect();
    if (found.length === 0) {
      await this.server.waitForEntry(blockMs);
      if (this.server.down) throw new Error("fake redis is down");
      found = collect();
    }
    return found.length > 0 ? found : null;
  }

  async zAdd(
    key: string,
    members: ReadonlyArray<{ member: string; score: number }>,
  ): Promise<void> {
    this.guard("ZADD");
    const set = this.server.zset(key);
    for (const { member, score } of members) set.set(member, score);
  }

  async zRem(key: string, member: string): Promise<void> {
    this.guard("ZREM");
    this.server.zset(key).delete(member);
  }

  async zRangeByScore(key: string, min: number | string, max: number | string): Promise<string[]> {
    this.guard("ZRANGEBYSCORE");
    const [lo, hi] = [bound(min, 0), bound(max, 0)];
    return Array.from(this.server.zset(key))
      .filter(([, score]) => score >= lo && score <= hi)
      .map(([member]) => member);
  }

  async zRemRangeByScore(key: string, min: number | string, max: number | string): Promise<void> {
    this.guard("ZREMRANGEBYSCORE");
    const [lo, hi] = [bound(min, 0), bound(max, 0)];
    const set = this.server.zset(key);
    for (const [member, score] of Array.from(set))
      if (score >= lo && score <= hi) set.delete(member);
  }

  async expire(): Promise<void> {
    this.guard("EXPIRE");
  }

  async disconnect(): Promise<void> {}
}
