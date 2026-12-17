import { describe, expect, it } from "bun:test";
import type { ServerFrame } from "@repo/match-core";
import { type RoomClient, RoomRegistry } from "../src/rooms";

class TestClient implements RoomClient {
  readonly frames: ServerFrame[] = [];
  constructor(
    readonly id: string,
    readonly seat?: number | undefined,
  ) {}
  send(frame: ServerFrame): void {
    this.frames.push(frame);
  }
  sendRaw(json: string): void {
    this.frames.push(JSON.parse(json) as ServerFrame);
  }
  types(): string[] {
    return this.frames.map((f) => f.type);
  }
  events(): number[] {
    return this.frames.flatMap((f) => (f.type === "event" ? [f.seq] : []));
  }
}

const KEY = "ludo:m1";

describe("publish", () => {
  it("numbers frames per room and delivers them to the sockets in it", () => {
    const rooms = new RoomRegistry();
    const a = new TestClient("a", 0);
    rooms.join(KEY, a, 0);
    expect(rooms.publish("ludo", "m1", { n: 1 })).toEqual({ seq: 1, delivered: 1 });
    expect(rooms.publish("ludo", "m1", { n: 2 })).toEqual({ seq: 2, delivered: 1 });
    // A room created later starts above every number handed out so far (see eviction below).
    expect(rooms.publish("ludo", "other", { n: 1 })).toEqual({ seq: 3, delivered: 0 });
    expect(rooms.publish("ludo", "other", { n: 2 })).toEqual({ seq: 4, delivered: 0 });
    expect(rooms.publish("ludo", "m1", { n: 3 })).toEqual({ seq: 3, delivered: 1 });
    expect(a.frames.filter((f) => f.type === "event")).toEqual([
      { type: "event", seq: 1, payload: { n: 1 } },
      { type: "event", seq: 2, payload: { n: 2 } },
      { type: "event", seq: 3, payload: { n: 3 } },
    ]);
  });

  it("keeps rooms of different games apart", () => {
    const rooms = new RoomRegistry();
    const ludo = new TestClient("l", 0);
    const chess = new TestClient("c", 0);
    rooms.join("ludo:m1", ludo, 0);
    rooms.join("chess:m1", chess, 0);
    rooms.publish("chess", "m1", "x");
    expect(ludo.events()).toEqual([]);
    expect(chess.events()).toEqual([1]);
  });

  it("starts numbering above the seq base", () => {
    const rooms = new RoomRegistry({ seqBase: 1_000 });
    expect(rooms.publish("ludo", "m1", null).seq).toBe(1_001);
  });
});

describe("join and resume", () => {
  it("answers a first join with hello at the current seq and no replay", () => {
    const rooms = new RoomRegistry();
    rooms.publish("ludo", "m1", "old");
    const a = new TestClient("a", 0);
    rooms.join(KEY, a, 0);
    expect(a.frames[0]).toEqual({ type: "hello", protocol: 1, room: KEY, seq: 1 });
    expect(a.types()).toEqual(["hello", "presence"]);
  });

  it("replays the frames after lastSeq from the ring buffer", () => {
    const rooms = new RoomRegistry();
    for (let i = 1; i <= 5; i++) rooms.publish("ludo", "m1", i);
    const a = new TestClient("a", 0);
    rooms.join(KEY, a, 3);
    expect(a.types()).toEqual(["hello", "event", "event", "presence"]);
    expect(a.events()).toEqual([4, 5]);
  });

  it("sends nothing to replay when the client is up to date", () => {
    const rooms = new RoomRegistry();
    rooms.publish("ludo", "m1", 1);
    const a = new TestClient("a", 0);
    rooms.join(KEY, a, 1);
    expect(a.types()).toEqual(["hello", "presence"]);
  });

  it("asks for a resync when lastSeq is older than the buffer", () => {
    const rooms = new RoomRegistry({ ringSize: 4 });
    for (let i = 1; i <= 10; i++) rooms.publish("ludo", "m1", i);
    const stale = new TestClient("a", 0);
    rooms.join(KEY, stale, 3);
    expect(stale.types()).toEqual(["hello", "resync_required", "presence"]);
    expect(stale.frames[1]).toEqual({ type: "resync_required", seq: 10 });
    const edge = new TestClient("b", 1);
    rooms.join(KEY, edge, 6);
    expect(edge.events()).toEqual([7, 8, 9, 10]);
  });

  it("asks for a resync when lastSeq is ahead of the room (relay restarted)", () => {
    const restarted = new RoomRegistry();
    restarted.publish("ludo", "m1", "after restart");
    const client = new TestClient("a", 0);
    restarted.join(KEY, client, 57);
    expect(client.types()).toEqual(["hello", "resync_required", "presence"]);
  });

  it("asks for a resync when the room is empty after a restart and lastSeq is non-zero", () => {
    const rooms = new RoomRegistry();
    const client = new TestClient("a", 0);
    rooms.join(KEY, client, 12);
    expect(client.types()).toEqual(["hello", "resync_required", "presence"]);
  });

  it("does not replay different frames under old numbers after a restart", () => {
    const before = new RoomRegistry({ seqBase: 1_000 });
    for (let i = 0; i < 3; i++) before.publish("ludo", "m1", `old-${i}`);
    // The client saw up to 1003 before the relay restarted; the new process starts higher.
    const after = new RoomRegistry({ seqBase: 5_000 });
    after.publish("ludo", "m1", "new-1");
    after.publish("ludo", "m1", "new-2");
    const client = new TestClient("a", 0);
    after.join(KEY, client, 1_003);
    expect(client.types()).toEqual(["hello", "resync_required", "presence"]);
  });
});

describe("sequence numbers across eviction", () => {
  function evictedAndRecreated(): RoomRegistry {
    let now = 0;
    const rooms = new RoomRegistry({ now: () => now, idleEvictMs: 1_000 });
    for (let i = 0; i < 5; i++) rooms.publish("ludo", "m1", `old-${i}`);
    now = 1_000;
    expect(rooms.sweep()).toBe(1);
    return rooms;
  }

  it("asks for a resync when the client missed frames of the evicted room", () => {
    const rooms = evictedAndRecreated();
    for (let i = 0; i < 8; i++) rooms.publish("ludo", "m1", `new-${i}`);
    // The client held seq 3 of the old room; the new room has since passed 3.
    const client = new TestClient("a", 0);
    rooms.join(KEY, client, 3);
    expect(client.types()).toEqual(["hello", "resync_required", "presence"]);
  });

  it("keeps numbering above the evicted room, so a client that was current just continues", () => {
    const rooms = evictedAndRecreated();
    rooms.publish("ludo", "m1", "new-0");
    rooms.publish("ludo", "m1", "new-1");
    const client = new TestClient("a", 0);
    rooms.join(KEY, client, 5);
    expect(client.events()).toEqual([6, 7]);
  });

  it("starts a room recreated after memory eviction above every number handed out", () => {
    const rooms = new RoomRegistry({ now: () => 0, maxBufferedBytes: 150 });
    rooms.publish("ludo", "a", "x".repeat(100));
    rooms.publish("ludo", "b", "y".repeat(100));
    expect(rooms.stats().rooms).toBe(1);
    const client = new TestClient("c", 0);
    rooms.join("ludo:a", client, 0);
    expect(client.frames[0]).toMatchObject({ type: "hello", seq: 2 });
  });
});

describe("presence", () => {
  it("tells a socket only its own seat, so a bot seat cannot be told from a human one", () => {
    const rooms = new RoomRegistry();
    const a = new TestClient("a", 0);
    const b = new TestClient("b", 1);
    const spectator = new TestClient("s");
    rooms.join(KEY, a, 0);
    rooms.join(KEY, b, 0);
    rooms.join(KEY, spectator, 0);
    expect(a.frames.filter((f) => f.type === "presence")).toEqual([
      { type: "presence", seats: [0] },
    ]);
    expect(b.frames.at(-1)).toEqual({ type: "presence", seats: [1] });
    expect(spectator.frames.at(-1)).toEqual({ type: "presence", seats: [] });
    rooms.leave(KEY, b);
    expect(a.frames.filter((f) => f.type === "presence")).toHaveLength(1);
  });
});

describe("memory", () => {
  it("drops rooms nobody is connected to after the idle time", () => {
    let now = 0;
    const evicted: string[] = [];
    const rooms = new RoomRegistry({
      now: () => now,
      idleEvictMs: 1_000,
      onEvict: (key) => evicted.push(key),
    });
    rooms.publish("ludo", "idle", 1);
    const watched = new TestClient("a", 0);
    rooms.join("ludo:watched", watched, 0);
    now = 1_000;
    expect(rooms.sweep()).toBe(1);
    expect(evicted).toEqual(["ludo:idle"]);
    expect(rooms.stats().rooms).toBe(1);
  });

  it("evicts the least recently used clientless rooms past the byte budget", () => {
    let now = 0;
    const rooms = new RoomRegistry({ now: () => now, maxBufferedBytes: 400 });
    const payload = "x".repeat(100);
    for (const id of ["a", "b", "c"]) {
      now += 1;
      rooms.publish("ludo", id, payload);
    }
    now += 1;
    rooms.publish("ludo", "d", payload);
    now += 1;
    rooms.publish("ludo", "e", payload);
    expect(rooms.stats().bufferedBytes).toBeLessThanOrEqual(400);
    const late = new TestClient("late", 0);
    rooms.join("ludo:a", late, 1);
    expect(late.types()).toContain("resync_required");
  });
});
