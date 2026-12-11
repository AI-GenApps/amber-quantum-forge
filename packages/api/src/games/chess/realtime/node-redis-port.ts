import { createClient } from "redis";
import type { RedisPort, StreamEntry, StreamReply } from "./redis-port";

type NodeRedisClient = ReturnType<typeof createClient>;

interface RawStreamReply {
  name: string | Buffer;
  messages: Array<{ id: string | Buffer; message: Record<string, string | Buffer> }>;
}

const text = (value: string | Buffer): string =>
  typeof value === "string" ? value : value.toString();

/** `RedisPort` over a node-redis (`redis` package) client. Connects lazily and retries on the next call. */
export class NodeRedisPort implements RedisPort {
  private connecting: Promise<void> | null = null;

  private readonly client: NodeRedisClient;

  constructor(client: unknown) {
    this.client = client as NodeRedisClient;
    // Without a listener an 'error' event would crash the process.
    this.client.on("error", (error: Error) => {
      console.error(
        JSON.stringify({ event: "chess_redis_error", message: error.message.slice(0, 200) }),
      );
    });
  }

  /**
   * Two connections to `url`: `command` fails fast while disconnected (a publish
   * must never stall a request) and `blocking` is the duplicate that parks in
   * `XREAD BLOCK` and queues commands through an outage.
   */
  static pair(url: string): { command: NodeRedisPort; blocking: NodeRedisPort } {
    const base = createClient({
      url,
      disableOfflineQueue: true,
      socket: {
        connectTimeout: 5_000,
        reconnectStrategy: (retries: number) => Math.min(100 * 2 ** Math.min(retries, 6), 3_000),
      },
    });
    const blocking = base.duplicate({ disableOfflineQueue: false });
    return { command: new NodeRedisPort(base), blocking: new NodeRedisPort(blocking) };
  }

  private async ready(): Promise<NodeRedisClient> {
    if (this.client.isReady) return this.client;
    if (!this.connecting) {
      this.connecting = (async () => {
        if (!this.client.isOpen) await this.client.connect();
        // A reconnecting client is open but not ready; wait for it briefly.
        for (let i = 0; i < 50 && !this.client.isReady; i++) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      })().finally(() => {
        this.connecting = null;
      });
    }
    await this.connecting;
    return this.client;
  }

  async xAdd(key: string, fields: Record<string, string>, maxLen: number): Promise<string> {
    const client = await this.ready();
    const id = await client.xAdd(key, "*", fields, {
      TRIM: { strategy: "MAXLEN", strategyModifier: "~", threshold: maxLen },
    });
    return text(id as string | Buffer);
  }

  async xLastId(key: string): Promise<string | null> {
    const client = await this.ready();
    const reply = await client.xRevRange(key, "+", "-", { COUNT: 1 });
    const first = (reply as StreamEntry[] | Array<{ id: string }> | null)?.[0];
    return first ? text(first.id) : null;
  }

  async xReadBlock(
    streams: ReadonlyArray<{ key: string; id: string }>,
    blockMs: number,
    count: number,
  ): Promise<StreamReply[] | null> {
    const client = await this.ready();
    const reply = (await client.xRead(
      streams.map(({ key, id }) => ({ key, id })),
      { BLOCK: blockMs, COUNT: count },
    )) as RawStreamReply[] | null;
    if (!reply) return null;
    return reply.map((stream) => ({
      key: text(stream.name),
      entries: stream.messages.map((entry) => ({
        id: text(entry.id),
        fields: Object.fromEntries(
          Object.entries(entry.message).map(([name, value]) => [name, text(value)]),
        ),
      })),
    }));
  }

  async zAdd(
    key: string,
    members: ReadonlyArray<{ member: string; score: number }>,
  ): Promise<void> {
    const client = await this.ready();
    await client.zAdd(
      key,
      members.map(({ member, score }) => ({ value: member, score })),
    );
  }

  async zRem(key: string, member: string): Promise<void> {
    const client = await this.ready();
    await client.zRem(key, member);
  }

  async zRangeByScore(key: string, min: number | string, max: number | string): Promise<string[]> {
    const client = await this.ready();
    const reply = await client.zRangeByScore(key, min, max);
    return (reply as Array<string | Buffer>).map(text);
  }

  async zRemRangeByScore(key: string, min: number | string, max: number | string): Promise<void> {
    const client = await this.ready();
    await client.zRemRangeByScore(key, min, max);
  }

  async expire(key: string, seconds: number): Promise<void> {
    const client = await this.ready();
    await client.expire(key, seconds);
  }

  async disconnect(): Promise<void> {
    if (this.client.isOpen) await this.client.close();
  }
}
