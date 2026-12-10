/// Room create/join load only the rows they need (ludo-e2e M3 perf): the
/// room by code (or its owner's rooms) and that room's one match, never the
/// environment's whole room/match/roster/ticket tables, in as few store
/// calls as the correctness guards allow.
import { describe, expect, it } from "vitest";
import type { LudoEnvironment } from "./contracts";
import type { MatchViewPublisher } from "./match-view-publisher";
import { InMemoryLudoStore } from "./memory-store";
import { createRoom, getRoom, joinRoom } from "./room-service";
import { createMatch } from "./service";
import type { LudoState, LudoStateScope, LudoStore } from "./store";

const ENVIRONMENT: LudoEnvironment = "debug";

interface Call {
  kind: "read" | "transact";
  scope: LudoStateScope | undefined;
  rooms: string[];
  matches: string[];
  players: number;
  tickets: number;
}

/** Records every store call with what its operation could see. */
function recordingStore(inner: InMemoryLudoStore): { store: LudoStore; calls: Call[] } {
  const calls: Call[] = [];
  const observe =
    <T>(kind: Call["kind"], scope: LudoStateScope | undefined, op: (s: LudoState) => Promise<T>) =>
    (state: LudoState) => {
      calls.push({
        kind,
        scope,
        rooms: state.rooms.map((r) => r.roomCode),
        matches: state.matches.map((m) => m.matchId),
        players: state.players.length,
        tickets: state.matchmakingTickets.length,
      });
      return op(state);
    };
  return {
    calls,
    store: {
      read: (env, op, scope) => inner.read(env, observe("read", scope, op), scope),
      transact: (env, op, scope) => inner.transact(env, observe("transact", scope, op), scope),
      tryWithLock: (env, name, op) => inner.tryWithLock(env, name, op),
    },
  };
}

/** An unrelated room, ticket and two-seat match the room paths must never load. */
async function seedUnrelated(store: InMemoryLudoStore): Promise<string> {
  const other = await createMatch(
    store,
    ENVIRONMENT,
    { subject: "stranger", mode: "classic", seats: 2, idempotencyKey: "other" },
    "direct",
  );
  await createRoom(store, ENVIRONMENT, {
    subject: "stranger",
    mode: "classic",
    seatTarget: 4,
    idempotencyKey: "r",
  });
  await store.transact(ENVIRONMENT, async (state) => {
    state.matchmakingTickets.push({
      ticketId: "t-other",
      environment: ENVIRONMENT,
      subject: "stranger",
      mode: "classic",
      seatTarget: 2,
      status: "searching",
      matchedMatchId: null,
      coinTier: null,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    return undefined;
  });
  return other.matchState.matchId;
}

function countingPublisher(): { publisher: MatchViewPublisher; published: string[] } {
  const published: string[] = [];
  return {
    published,
    publisher: {
      publish: async (_app, _env, _matchId, view) => {
        published.push(view.matchState.status);
      },
    },
  };
}

describe("room paths load only their own rows", () => {
  it("createRoom runs one transaction over the owner's rooms and the candidate code", async () => {
    const inner = new InMemoryLudoStore();
    await seedUnrelated(inner);
    const { store, calls } = recordingStore(inner);
    const created = await createRoom(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k",
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ kind: "transact", rooms: [], matches: [], players: 0 });
    expect(calls[0]?.scope?.roomOwners).toEqual(["alice"]);
    expect(calls[0]?.scope?.roomCodes).toEqual([created.room.roomCode]);
    // The owner-scoped dedup still finds the open room.
    const again = await createRoom(store, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k2",
    });
    expect(again).toMatchObject({ idempotent: true, room: { roomCode: created.room.roomCode } });
  });

  it("a first join takes four store calls, sees no unrelated row and publishes once", async () => {
    const inner = new InMemoryLudoStore();
    const otherMatchId = await seedUnrelated(inner);
    const { room } = await createRoom(inner, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k",
    });
    const { store, calls } = recordingStore(inner);
    const { publisher, published } = countingPublisher();

    const joined = await joinRoom(
      store,
      ENVIRONMENT,
      { subject: "bob", roomCode: room.roomCode, idempotencyKey: "join" },
      { matchViewPublisher: publisher },
    );

    expect(joined.room).toMatchObject({ status: "matched", matchId: joined.matchState.matchId });
    expect(joined.matchState.status).toBe("active");
    // Room read, create-match transact, room bind, join transact: no
    // pre-reads, no publish read-back, no final room re-read.
    expect(calls.map((c) => c.kind)).toEqual(["read", "transact", "transact", "transact"]);
    for (const call of calls) {
      expect(call.rooms.every((code) => code === room.roomCode)).toBe(true);
      expect(call.matches).not.toContain(otherMatchId);
      expect(call.tickets).toBe(0);
      expect(call.scope?.matchRowsOnly).toBe(true);
    }
    expect(published).toEqual(["active"]);
    // The owner still reads the bound room through the narrowed getRoom.
    const owner = await getRoom(store, ENVIRONMENT, "alice", room.roomCode);
    expect(owner.room).toMatchObject({ status: "matched", matchId: joined.matchState.matchId });
  });

  it("a later join of a bound 4-seat room is two store calls", async () => {
    const inner = new InMemoryLudoStore();
    await seedUnrelated(inner);
    const { room } = await createRoom(inner, ENVIRONMENT, {
      subject: "alice",
      mode: "classic",
      seatTarget: 4,
      idempotencyKey: "k",
    });
    await joinRoom(inner, ENVIRONMENT, {
      subject: "bob",
      roomCode: room.roomCode,
      idempotencyKey: "b",
    });
    const { store, calls } = recordingStore(inner);
    const joined = await joinRoom(store, ENVIRONMENT, {
      subject: "carol",
      roomCode: room.roomCode,
      idempotencyKey: "c",
    });
    expect(joined.matchState.players.map((p) => p.subject)).toEqual(["alice", "bob", "carol"]);
    expect(calls.map((c) => c.kind)).toEqual(["read", "transact"]);
    expect(calls[1]).toMatchObject({ rooms: [], tickets: 0, players: 2 });
  });
});
