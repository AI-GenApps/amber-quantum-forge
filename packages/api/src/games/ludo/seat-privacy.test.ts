import { describe, expect, it } from "vitest";
import { listActiveMatches } from "./active-matches";
import { botDifficultyOf, chooseBotMove } from "./bot-mover";
import {
  createMatchState,
  LUDO_RULESET_CLASSIC,
  type LudoMatchState,
  type LudoToken,
} from "./engine";
import { LudoTicketConflictError } from "./errors";
import { tableGame } from "./friend-test-support";
import { getMatchState, getMatchView } from "./match-reads";
import { cancelTicket, createTicket, getTicket, sweepMatchmaking } from "./matchmaking-service";
import { InMemoryLudoStore } from "./memory-store";
import { createRoom } from "./room-service";
import { botPersonaFor, LUDO_AVATAR_IDS, rosterPersonas, seatPublicId } from "./seat-identity";
import type { LudoState, LudoStateScope } from "./store";
import { matchViewToWire, roomToWire, toAdminWireMatchState, toWireMatchState } from "./wire";

const ENVIRONMENT = "debug" as const;
const ALICE = "uid-alice-1234";

async function botFilledMatch(store = new InMemoryLudoStore()) {
  const { ticket } = await createTicket(store, ENVIRONMENT, {
    subject: ALICE,
    mode: "classic",
    seatTarget: 2,
    idempotencyKey: "k1",
  });
  await store.transact(ENVIRONMENT, async (state) => {
    const row = state.matchmakingTickets.find((t) => t.ticketId === ticket.ticketId);
    if (row) row.createdAt = new Date(Date.now() - 60_000).toISOString();
    return undefined;
  });
  await sweepMatchmaking(store, ENVIRONMENT);
  const matchId = store.snapshot(ENVIRONMENT).matches[0].matchId;
  return { store, matchId };
}

describe("seat privacy on the wire", () => {
  it("never tells a client which seat is a bot or what another seat's uid is", async () => {
    const { store, matchId } = await botFilledMatch();
    const { matchState: state } = await getMatchState(store, ENVIRONMENT, ALICE, matchId);
    const matchState = toWireMatchState(state, ALICE);
    const text = JSON.stringify(matchState);
    expect(text).not.toContain("bot:");
    expect(text).not.toContain("is_bot");
    const own = matchState.players.find((p) => p.seat === 0);
    const other = matchState.players.find((p) => p.seat === 1);
    expect(own?.subject).toBe(ALICE);
    expect(other?.subject).toBe(seatPublicId(matchId, 1));
    expect(other?.display_name).toBeTruthy();
    expect(LUDO_AVATAR_IDS).toContain(other?.avatar_id);
  });

  it("tells each viewer their own seat in your_seat, and nobody else's", async () => {
    const { store, matchId } = await botFilledMatch();
    const { matchState: state } = await getMatchState(store, ENVIRONMENT, ALICE, matchId);
    expect(toWireMatchState(state, ALICE).your_seat).toBe(0);
    // A viewer who is not seated (or a state fanned out to everyone) has no seat.
    expect(toWireMatchState(state, "uid-stranger").your_seat).toBeNull();
    expect(toWireMatchState(state, null).your_seat).toBeNull();
    expect(toAdminWireMatchState(state).your_seat).toBeNull();
  });

  it("fanned-out state (viewer null) reveals no uid at all", async () => {
    const { store, matchId } = await botFilledMatch();
    const { matchView } = await getMatchView(store, ENVIRONMENT, ALICE, matchId);
    const wire = matchViewToWire(matchView, null);
    const text = JSON.stringify(wire);
    expect(text).not.toContain(ALICE);
    expect(text).not.toContain("bot:");
    expect(text).not.toContain("bot_filled");
    expect(wire.match_state.players.map((p) => p.subject)).toEqual([
      seatPublicId(matchId, 0),
      seatPublicId(matchId, 1),
    ]);
  });

  it("the admin wire keeps the full truth", async () => {
    const { store, matchId } = await botFilledMatch();
    const { matchView } = await getMatchView(store, ENVIRONMENT, ALICE, matchId);
    const admin = toAdminWireMatchState(matchView.matchState);
    expect(admin.players[0].subject).toBe(ALICE);
    expect(admin.players[1].subject.startsWith("bot:")).toBe(true);
    expect(toWireMatchState(matchView.matchState, ALICE).players[1].subject).not.toContain("bot:");
  });

  it("active matches expose seat ids and personas but no bot flag", async () => {
    const { store, matchId } = await botFilledMatch();
    const [summary] = await listActiveMatches(store, ENVIRONMENT, ALICE);
    expect(summary.seats.map((s) => s.seatId)).toEqual([
      seatPublicId(matchId, 0),
      seatPublicId(matchId, 1),
    ]);
    const text = JSON.stringify(summary);
    expect(text).not.toContain("isBot");
    expect(text).not.toContain("bot:");
  });

  it("a room owner's uid is shown to the owner only", async () => {
    const store = new InMemoryLudoStore();
    const { room } = await createRoom(store, ENVIRONMENT, {
      subject: ALICE,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "r1",
    });
    expect(roomToWire(room, ALICE).owner_subject).toBe(ALICE);
    const seenByOther = roomToWire(room, "uid-bob");
    expect(seenByOther.owner_subject).not.toBe(ALICE);
    expect(JSON.stringify(seenByOther)).not.toContain(ALICE);
  });
});

describe("bot personas", () => {
  it("are deterministic for a match and seat, and distinct within a match", () => {
    const first = botPersonaFor("match-1", 1);
    expect(botPersonaFor("match-1", 1)).toEqual(first);
    const second = botPersonaFor("match-1", 2, [{ persona: first }]);
    expect(second.name).not.toBe(first.name);
    expect(LUDO_AVATAR_IDS).toContain(first.avatarId);
  });

  it("are stored on the bot's seat when a ticket is bot-filled", async () => {
    const { store, matchId } = await botFilledMatch();
    const seated = store.snapshot(ENVIRONMENT).players.filter((p) => p.matchId === matchId);
    const bot = seated.find((p) => p.isBot);
    // Derived across the roster: the persona avoids the names already taken by earlier seats.
    expect(bot?.persona).toEqual(
      botPersonaFor(
        matchId,
        1,
        seated.filter((p) => !p.isBot),
      ),
    );
  });

  it("rows written before personas covered humans get distinct derived names", () => {
    const rows = [0, 1, 2, 3].map((seat) => ({
      matchId: "match-legacy",
      environment: ENVIRONMENT,
      seat,
      subject: `uid-${seat}`,
      isBot: false,
      botDifficulty: null,
      displayNameCache: null,
      persona: null,
      connectedAt: null,
      missCount: 0,
    }));
    const personas = rosterPersonas(rows);
    const names = [0, 1, 2, 3].map((seat) => personas.get(seat)?.name);
    expect(new Set(names).size).toBe(4);
    expect(personas.get(0)).toEqual(botPersonaFor("match-legacy", 0));
    expect(rosterPersonas(rows)).toEqual(personas);
  });

  it("a takeover seat with no stored difficulty plays medium", () => {
    expect(botDifficultyOf([], 3)).toBe("medium");
  });
});

describe("bot skill", () => {
  function stateWithTwoMoves(): LudoMatchState {
    const base = createMatchState({
      ruleset: LUDO_RULESET_CLASSIC,
      subjects: ["s0", "s1"],
    });
    const yard = (id: number) => ({ id, pathPosition: -1 });
    const tokens: LudoToken[][] = [
      [{ id: 0, pathPosition: 5 }, { id: 1, pathPosition: 20 }, yard(2), yard(3)],
      [yard(0), yard(1), yard(2), yard(3)],
    ];
    return {
      ...base,
      phase: "awaitingMove",
      currentRoll: 2,
      players: base.players.map((p, seat) => ({ ...p, tokens: tokens[seat] })),
    };
  }

  function blunderRate(difficulty: "easy" | "medium" | "hard"): number {
    const state = stateWithTwoMoves();
    const best = chooseBotMove(state);
    let blunders = 0;
    const trials = 4000;
    for (let i = 0; i < trials; i += 1) {
      if (chooseBotMove(state, { difficulty, seed: `seed-${i}` }) !== best) blunders += 1;
    }
    return blunders / trials;
  }

  it("blunders about as often as the difficulty says", () => {
    expect(blunderRate("easy")).toBeGreaterThan(0.3);
    expect(blunderRate("easy")).toBeLessThan(0.4);
    expect(blunderRate("medium")).toBeGreaterThan(0.14);
    expect(blunderRate("medium")).toBeLessThan(0.22);
    expect(blunderRate("hard")).toBeGreaterThan(0.03);
    expect(blunderRate("hard")).toBeLessThan(0.09);
  });

  it("is deterministic for a seed", () => {
    const state = stateWithTwoMoves();
    const skill = { difficulty: "easy" as const, seed: "same" };
    expect(chooseBotMove(state, skill)).toBe(chooseBotMove(state, skill));
  });

  it("never blunders when there is only one legal move", () => {
    const base = stateWithTwoMoves();
    const state: LudoMatchState = {
      ...base,
      players: base.players.map((p, seat) =>
        seat === 0
          ? { ...p, tokens: p.tokens.map((t) => (t.id === 0 ? t : { ...t, pathPosition: -1 })) }
          : p,
      ),
    };
    for (let i = 0; i < 200; i += 1) {
      expect(chooseBotMove(state, { difficulty: "easy", seed: `s${i}` })).toBe(0);
    }
  });
});

describe("ticket scope and duplicate create", () => {
  it("create, poll and cancel see only the caller's own searching ticket and the ticket asked for", async () => {
    const BOB = "uid-bob-5678";
    /** What every operation of the store was handed: the rows it could see. */
    interface Seen {
      matches: string[];
      players: number;
      rooms: string[];
      tickets: string[];
    }
    class ObservedStore extends InMemoryLudoStore {
      seen: Seen[] = [];
      private note(state: LudoState) {
        this.seen.push({
          matches: state.matches.map((m) => m.matchId),
          players: state.players.length,
          rooms: state.rooms.map((r) => r.roomCode),
          tickets: state.matchmakingTickets.map((t) => t.ticketId),
        });
      }
      override async read<T>(
        environment: Parameters<InMemoryLudoStore["read"]>[0],
        operation: (state: LudoState) => Promise<T>,
        scope?: LudoStateScope,
      ): Promise<T> {
        return super.read(
          environment,
          async (state) => {
            this.note(state);
            return operation(state);
          },
          scope,
        );
      }
      override async transact<T>(
        environment: Parameters<InMemoryLudoStore["transact"]>[0],
        operation: (state: LudoState) => Promise<T>,
        scope?: LudoStateScope,
      ): Promise<T> {
        return super.transact(
          environment,
          async (state) => {
            this.note(state);
            return operation(state);
          },
          scope,
        );
      }
    }

    // Other rows that must stay invisible: a bot-filled match (with Alice's matched ticket from
    // it, her finished history), a room, and Bob's searching ticket.
    const store = new ObservedStore();
    await botFilledMatch(store);
    await createRoom(store, ENVIRONMENT, {
      subject: BOB,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "r1",
    });
    const bob = await createTicket(store, ENVIRONMENT, {
      subject: BOB,
      mode: "classic",
      seatTarget: 3,
      idempotencyKey: "bob-1",
    });
    const history = store.snapshot(ENVIRONMENT);
    const matchedId = history.matchmakingTickets.find((t) => t.subject === ALICE)?.ticketId;
    expect(matchedId).toBeDefined();
    expect(history.matches.length).toBeGreaterThan(0);

    const assertOnly = (allowedTickets: string[]) => {
      expect(store.seen.length).toBeGreaterThan(0);
      for (const seen of store.seen) {
        expect(seen.matches).toEqual([]);
        expect(seen.players).toBe(0);
        expect(seen.rooms).toEqual([]);
        expect(seen.tickets).not.toContain(matchedId);
        expect(seen.tickets).not.toContain(bob.ticket.ticketId);
        for (const id of seen.tickets) expect(allowedTickets).toContain(id);
      }
      store.seen = [];
    };

    store.seen = [];
    const created = await createTicket(store, ENVIRONMENT, {
      subject: ALICE,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k2",
    });
    assertOnly([created.ticket.ticketId]);

    const polled = await getTicket(store, ENVIRONMENT, ALICE, created.ticket.ticketId);
    expect(polled.ticket.status).toBe("searching");
    assertOnly([created.ticket.ticketId]);

    const cancelled = await cancelTicket(store, ENVIRONMENT, ALICE, created.ticket.ticketId);
    expect(cancelled.ticket.status).toBe("cancelled");
    assertOnly([created.ticket.ticketId]);

    // The other rows are untouched by all of it.
    const after = store.snapshot(ENVIRONMENT);
    expect(after.matches).toHaveLength(history.matches.length);
    expect(after.matchmakingTickets.find((t) => t.ticketId === bob.ticket.ticketId)?.status).toBe(
      "searching",
    );
  });

  it("returns the winning ticket when a concurrent create of the same search hits the unique index", async () => {
    class RacingStore extends InMemoryLudoStore {
      raced = false;
      override async transact<T>(
        environment: Parameters<InMemoryLudoStore["transact"]>[0],
        operation: Parameters<InMemoryLudoStore["transact"]>[1] & ((state: never) => Promise<T>),
        scope?: LudoStateScope,
      ): Promise<T> {
        if (!this.raced) {
          this.raced = true;
          // The concurrent request's ticket commits first, then ours loses the unique index.
          await super.transact(environment, async (state) => {
            const now = new Date().toISOString();
            state.matchmakingTickets.push({
              ticketId: "winner",
              environment,
              subject: ALICE,
              mode: "classic",
              seatTarget: 2,
              coinTier: null,
              status: "searching",
              matchedMatchId: null,
              idempotencyKey: "other",
              createdAt: now,
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
              updatedAt: now,
            } as never);
            return undefined;
          });
          throw new LudoTicketConflictError();
        }
        return super.transact(environment, operation as never, scope) as Promise<T>;
      }
    }
    const store = new RacingStore();
    const result = await createTicket(store, ENVIRONMENT, {
      subject: ALICE,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    expect(result.idempotent).toBe(true);
    expect(result.ticket.ticketId).toBe("winner");
  });

  it("keeps the 409 when the winner is a different search", async () => {
    class RacingStore extends InMemoryLudoStore {
      override async transact<T>(): Promise<T> {
        throw new LudoTicketConflictError();
      }
    }
    await expect(
      createTicket(new RacingStore(), ENVIRONMENT, {
        subject: ALICE,
        mode: "classic",
        seatTarget: 2,
        idempotencyKey: "k1",
      }),
    ).rejects.toBeInstanceOf(LudoTicketConflictError);
  });
});

it("shares only table controls and keeps reclaim and check-ins private", async () => {
  const store = new InMemoryLudoStore();
  const g = await tableGame(store);
  await g.act(1, "bot", (await g.leave(0)).matchState.friendControls?.electorate, 0);
  const state = await g.read();
  expect(toWireMatchState(state, g.seats[0]).can_reclaim_seat).toBe(true);
  expect(toWireMatchState(state, g.seats[1]).can_reclaim_seat).toBeUndefined();
  const shared = toWireMatchState(state, null);
  expect(shared.friend_controls?.bots).toEqual([0]);
  for (const secret of [...g.seats, "can_reclaim_seat", "seen", "isBot", "botDifficulty"])
    expect(JSON.stringify(shared)).not.toContain(secret);
});
