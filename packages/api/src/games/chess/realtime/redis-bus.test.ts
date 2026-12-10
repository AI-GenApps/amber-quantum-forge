import { describe, expect, it } from "vitest";
import type { ChessMatchEvent } from "../contracts";
import type { BusMessage } from "./bus";
import { FakeRedisServer } from "./fake-redis";
import { presenceKey, RedisFanoutBus, streamKey, wakeKey } from "./redis-bus";
import { sleep } from "./test-support";

const event = (seq: number): ChessMatchEvent => ({
  matchId: "m1",
  seq,
  type: "move",
  actorUid: "u",
  clientId: `c-${seq}`,
  payload: {},
  createdAt: new Date().toISOString(),
});

const bus = (server: FakeRedisServer, instanceId: string, blockMs = 200) =>
  new RedisFanoutBus({
    instanceId,
    command: server.connect(),
    blocking: server.connect(),
    blockMs,
  });

const collect = () => {
  const seen: BusMessage[] = [];
  return { seen, handler: (message: BusMessage) => void seen.push(message) };
};

const until = async (condition: () => boolean, timeoutMs = 1_000) => {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeoutMs) throw new Error("condition not met");
    await sleep(5);
  }
};

describe("RedisFanoutBus", () => {
  it("delivers another instance's events and skips its own (origin tag)", async () => {
    const server = new FakeRedisServer();
    const a = bus(server, "inst-a");
    const b = bus(server, "inst-b");
    const onA = collect();
    const onB = collect();
    await a.subscribe("m1", onA.handler);
    await b.subscribe("m1", onB.handler);

    await a.publish("m1", { kind: "events", events: [event(1)] });
    await until(() => onB.seen.length === 1);
    expect(onB.seen[0]).toMatchObject({ kind: "events", events: [{ seq: 1 }] });

    await b.publish("m1", { kind: "events", events: [event(2)] });
    await until(() => onA.seen.length === 1);
    expect(onA.seen[0]).toMatchObject({ events: [{ seq: 2 }] });
    // Neither saw its own entry.
    await sleep(50);
    expect(onA.seen).toHaveLength(1);
    expect(onB.seen).toHaveLength(1);
    // The stream entry carries the origin and is capped by MAXLEN.
    expect(server.entries(streamKey("m1"))[0]?.fields.origin).toBe("inst-a");
    await Promise.all([a.close(), b.close()]);
  });

  it("seeds the cursor at the newest entry so older entries are not replayed", async () => {
    const server = new FakeRedisServer();
    const a = bus(server, "inst-a");
    const b = bus(server, "inst-b");
    await a.publish("m1", { kind: "events", events: [event(1)] });
    await a.publish("m1", { kind: "events", events: [event(2)] });
    const onB = collect();
    await b.subscribe("m1", onB.handler);
    await sleep(60);
    expect(onB.seen).toHaveLength(0);
    await a.publish("m1", { kind: "events", events: [event(3)] });
    await until(() => onB.seen.length === 1);
    expect(onB.seen[0]).toMatchObject({ events: [{ seq: 3 }] });
    await Promise.all([a.close(), b.close()]);
  });

  it("starts reading a newly subscribed match without waiting for the block to expire", async () => {
    const server = new FakeRedisServer();
    const a = bus(server, "inst-a", 60_000);
    const b = bus(server, "inst-b", 60_000);
    const first = collect();
    const second = collect();
    await b.subscribe("m1", first.handler);
    await sleep(20);
    await b.subscribe("m2", second.handler);
    await a.publish("m2", { kind: "events", events: [{ ...event(1), matchId: "m2" }] });
    await until(() => second.seen.length === 1, 500);
    // The wake stream of the reading instance exists and is trimmed.
    expect(server.streamLength(wakeKey("inst-b"))).toBeLessThanOrEqual(1);
    await Promise.all([a.close(), b.close()]);
  });

  it("trims each stream to about 200 entries", async () => {
    const server = new FakeRedisServer();
    const a = bus(server, "inst-a");
    for (let seq = 1; seq <= 230; seq++)
      await a.publish("m1", { kind: "events", events: [event(seq)] });
    expect(server.streamLength(streamKey("m1"))).toBe(200);
    expect(server.log.filter((c) => c === "XADD")).toHaveLength(230);
    await a.close();
  });

  it("relays presence notifications and recovers after an outage", async () => {
    const server = new FakeRedisServer();
    const a = bus(server, "inst-a");
    const b = bus(server, "inst-b");
    const onB = collect();
    let recovered = 0;
    b.onRecover(() => {
      recovered += 1;
    });
    await b.subscribe("m1", onB.handler);
    await a.publish("m1", { kind: "presence" });
    await until(() => onB.seen.length === 1);
    expect(onB.seen[0]).toEqual({ kind: "presence" });

    server.down = true;
    await expect(a.publish("m1", { kind: "presence" })).rejects.toThrow();
    await sleep(350);
    server.down = false;
    await until(() => recovered > 0, 3_000);
    await Promise.all([a.close(), b.close()]);
  });
});

describe("Redis presence", () => {
  it("lists live members across instances and ignores stale ones", async () => {
    const server = new FakeRedisServer();
    const a = bus(server, "inst-a");
    const b = bus(server, "inst-b");
    const now = 1_000_000;
    await a.presence.touch("m1", ["alice"], now);
    await b.presence.touch("m1", ["bob"], now);
    expect([...(await a.presence.online("m1", now + 1_000))].sort()).toEqual(["alice", "bob"]);
    // 31 s later without a heartbeat both are stale; a fresh heartbeat revives one.
    await a.presence.touch("m1", ["alice"], now + 31_000);
    expect([...(await b.presence.online("m1", now + 32_000))]).toEqual(["alice"]);
    await b.presence.remove("m1", "bob");
    await a.presence.remove("m1", "alice");
    expect((await a.presence.online("m1", now + 33_000)).size).toBe(0);
    expect(presenceKey("m1")).toBe("presence:chess:m1");
    await Promise.all([a.close(), b.close()]);
  });
});
