import { describe, expect, it } from "bun:test";
import { readRelayConfig } from "../src/config";
import { MinHeap } from "../src/heap";
import { Heartbeat, type HeartbeatPayload } from "../src/heartbeat";
import { silentLogger } from "../src/log";
import { percentile } from "../src/percentile";

describe("MinHeap", () => {
  it("pops in order whatever the insertion order", () => {
    const heap = new MinHeap<number>((a, b) => a < b);
    const input = [5, 3, 9, 1, 7, 3, 8, 2];
    for (const n of input) heap.push(n);
    expect(heap.size).toBe(8);
    expect(heap.peek()).toBe(1);
    const out: number[] = [];
    for (let n = heap.pop(); n !== undefined; n = heap.pop()) out.push(n);
    expect(out).toEqual([...input].sort((a, b) => a - b));
    expect(heap.pop()).toBeUndefined();
  });
});

describe("percentile", () => {
  it("uses nearest rank and tolerates an empty sample", () => {
    expect(percentile([], 50)).toBeNull();
    expect(percentile([10, 20, 30, 40], 50)).toBe(20);
    expect(percentile([10, 20, 30, 40], 95)).toBe(40);
    expect(percentile([7], 95)).toBe(7);
  });
});

describe("readRelayConfig", () => {
  const good = {
    DATABASE_URL: "postgres://relay@db.test/app",
    MATCH_API_BASE_URL: "https://api.example.test",
    MATCH_RELAY_HMAC_SECRET: "h".repeat(32),
    MATCH_RELAY_TOKEN_SECRET: "t".repeat(32),
  };

  it("reads a complete environment and applies defaults", () => {
    const config = readRelayConfig({ ...good, PORT: "9000", RELAY_INSTANCE_ID: "relay-1" });
    expect(config.port).toBe(9000);
    expect(config.instanceId).toBe("relay-1");
    expect(config.maxSocketsPerRoom).toBe(16);
    expect(readRelayConfig(good).port).toBe(8080);
  });

  it("lists every problem at once and never echoes a secret", () => {
    let message = "";
    try {
      readRelayConfig({
        MATCH_API_BASE_URL: "ftp://nope",
        MATCH_RELAY_HMAC_SECRET: "short-secret",
        PORT: "-1",
      });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("DATABASE_URL is required");
    expect(message).toContain("MATCH_API_BASE_URL must be an http(s) URL");
    expect(message).toContain("MATCH_RELAY_HMAC_SECRET must be at least 32 characters");
    expect(message).toContain("MATCH_RELAY_TOKEN_SECRET is required");
    expect(message).toContain("PORT must be a positive integer");
    expect(message).not.toContain("short-secret");
  });
});

describe("Heartbeat", () => {
  const payload: HeartbeatPayload = {
    version: "t",
    startedAt: "2026-12-16T12:00:00.000Z",
    sockets: 2,
    rooms: 1,
    timersArmed: 3,
    schedulerLagP50Ms: 4,
    schedulerLagP95Ms: 9,
    lastFireAt: null,
    fires: 0,
    failures: 0,
  };

  it("writes the payload and the leader flag, and survives a failing sink", async () => {
    const writes: Array<{ id: string; payload: HeartbeatPayload; leader: boolean }> = [];
    let fail = false;
    const heartbeat = new Heartbeat(
      "relay-1",
      {
        async write(id, p, leader) {
          if (fail) throw new Error("db down");
          writes.push({ id, payload: p, leader });
        },
      },
      { payload: () => payload, isLeader: () => true },
      silentLogger,
    );
    await heartbeat.beat();
    fail = true;
    await heartbeat.beat();
    expect(writes).toEqual([{ id: "relay-1", payload, leader: true }]);
  });
});
