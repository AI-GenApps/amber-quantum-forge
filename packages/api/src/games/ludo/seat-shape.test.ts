import { describe, expect, it } from "vitest";
import { listActiveMatches } from "./active-matches";
import { ludoBotFillReadyAtMs } from "./bot-fill-policy";
import { getMatchState, getMatchView } from "./match-reads";
import {
  createTicket,
  expireTicket,
  getTicket,
  getTicketByIdempotencyKey,
  LUDO_MATCHMAKING_LOCK,
  sweepMatchmaking,
} from "./matchmaking-service";
import { InMemoryLudoStore } from "./memory-store";
import { matchViewToWire, toWireMatchState } from "./wire";

const ENVIRONMENT = "debug" as const;
const ALICE = "uid-alice-1234";
const BOB = "uid-bob-5678";

async function ticketFor(store: InMemoryLudoStore, subject: string, seatTarget = 2, key = "k1") {
  const { ticket } = await createTicket(store, ENVIRONMENT, {
    subject,
    mode: "classic",
    seatTarget,
    idempotencyKey: key,
  });
  return ticket;
}

async function setTicketTimes(
  store: InMemoryLudoStore,
  ticketId: string,
  times: { createdAt?: number; expiresAt?: number },
) {
  await store.transact(ENVIRONMENT, async (state) => {
    const row = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
    if (row && times.createdAt !== undefined)
      row.createdAt = new Date(times.createdAt).toISOString();
    if (row && times.expiresAt !== undefined)
      row.expiresAt = new Date(times.expiresAt).toISOString();
    return undefined;
  });
}

async function humanVsBot() {
  const store = new InMemoryLudoStore();
  const ticket = await ticketFor(store, ALICE);
  await setTicketTimes(store, ticket.ticketId, { createdAt: Date.now() - 60_000 });
  await sweepMatchmaking(store, ENVIRONMENT);
  return { store, matchId: store.snapshot(ENVIRONMENT).matches[0].matchId };
}

async function humanVsHuman() {
  const store = new InMemoryLudoStore();
  await ticketFor(store, ALICE);
  await ticketFor(store, BOB, 2, "k2");
  await sweepMatchmaking(store, ENVIRONMENT);
  return { store, matchId: store.snapshot(ENVIRONMENT).matches[0].matchId };
}

/** The shape of the other seat on every client-facing surface, for the viewer ALICE. */
async function otherSeatShapes(store: InMemoryLudoStore, matchId: string) {
  const { matchState } = await getMatchState(store, ENVIRONMENT, ALICE, matchId);
  const http = toWireMatchState(matchState, ALICE).players.find((p) => p.seat === 1);
  const { matchView } = await getMatchView(store, ENVIRONMENT, ALICE, matchId);
  const firestore = matchViewToWire(matchView, null).match_state.players.find((p) => p.seat === 1);
  const [summary] = await listActiveMatches(store, ENVIRONMENT, ALICE);
  const active = summary.seats.find((s) => s.seat === 1);
  return { http, firestore, active };
}

function shapeOf(value: object | undefined) {
  return Object.entries(value ?? {})
    .map(
      ([key, entry]) => `${key}:${entry === null || entry === undefined ? "null" : typeof entry}`,
    )
    .sort();
}

describe("a human seat looks like a bot seat", () => {
  it("gives the other seat the same keys and the same null pattern, on every surface", async () => {
    const withBot = await humanVsBot();
    const withHuman = await humanVsHuman();
    const bot = await otherSeatShapes(withBot.store, withBot.matchId);
    const human = await otherSeatShapes(withHuman.store, withHuman.matchId);

    for (const surface of ["http", "firestore", "active"] as const) {
      expect(shapeOf(bot[surface])).toEqual(shapeOf(human[surface]));
    }
    // Every seat has a name and an avatar, so their presence says nothing.
    for (const seat of [bot.http, bot.firestore, human.http, human.firestore]) {
      expect(seat?.display_name).toBeTruthy();
      expect(seat?.avatar_id).toBeTruthy();
    }
    for (const seat of [bot.active, human.active]) {
      expect(seat?.displayName).toBeTruthy();
      expect(seat?.avatarId).toBeTruthy();
    }
  });

  it("stores a persona for every seat, human or bot", async () => {
    const { store } = await humanVsHuman();
    const players = store.snapshot(ENVIRONMENT).players;
    expect(players).toHaveLength(2);
    for (const player of players) expect(player.persona).toBeTruthy();
    expect(players[0].persona?.name).not.toBe(players[1].persona?.name);
  });
});

describe("ticket expiry", () => {
  it("expires an overdue searching ticket on read and records ticket_expired", async () => {
    const store = new InMemoryLudoStore();
    const ticket = await ticketFor(store, ALICE);
    await setTicketTimes(store, ticket.ticketId, { expiresAt: Date.now() - 1_000 });
    const result = await getTicket(store, ENVIRONMENT, ALICE, ticket.ticketId);
    expect(result.ticket.status).toBe("expired");
    expect(store.snapshot(ENVIRONMENT).matchmakingTickets[0].status).toBe("expired");
    expect(store.telemetry.named("ticket_expired")).toHaveLength(1);
  });

  it("an idempotent replay of an expired ticket reports it expired", async () => {
    const store = new InMemoryLudoStore();
    const ticket = await ticketFor(store, ALICE);
    await setTicketTimes(store, ticket.ticketId, { expiresAt: Date.now() - 1_000 });
    const replay = await createTicket(store, ENVIRONMENT, {
      subject: ALICE,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k1",
    });
    expect(replay.idempotent).toBe(true);
    expect(replay.ticket.status).toBe("expired");
    expect(store.telemetry.named("ticket_expired")).toHaveLength(1);
  });

  it("a new search with a new key supersedes an overdue ticket instead of returning it", async () => {
    const store = new InMemoryLudoStore();
    const stale = await ticketFor(store, ALICE);
    await setTicketTimes(store, stale.ticketId, { expiresAt: Date.now() - 1_000 });
    const fresh = await createTicket(store, ENVIRONMENT, {
      subject: ALICE,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: "k2",
    });
    expect(fresh.idempotent).toBe(false);
    expect(fresh.ticket.ticketId).not.toBe(stale.ticketId);
    expect(fresh.ticket.status).toBe("searching");
    const rows = store.snapshot(ENVIRONMENT).matchmakingTickets;
    expect(rows.find((t) => t.ticketId === stale.ticketId)?.status).toBe("expired");
    expect(rows.filter((t) => t.status === "searching")).toHaveLength(1);
  });

  it("looking a ticket up by idempotency key expires an overdue one", async () => {
    const store = new InMemoryLudoStore();
    const ticket = await ticketFor(store, ALICE);
    await setTicketTimes(store, ticket.ticketId, { expiresAt: Date.now() - 1_000 });
    const found = await getTicketByIdempotencyKey(store, ENVIRONMENT, ALICE, "k1");
    expect(found.ticket.status).toBe("expired");
    expect(store.snapshot(ENVIRONMENT).matchmakingTickets[0].status).toBe("expired");
  });

  it("does not expire a ticket while a matchmaking sweep holds the lock", async () => {
    const store = new InMemoryLudoStore();
    const ticket = await ticketFor(store, ALICE);
    await setTicketTimes(store, ticket.ticketId, { expiresAt: Date.now() - 1_000 });
    // A sweep is seating the ticket's player: expiring it now would strand them in the match.
    const during = await store.tryWithLock(ENVIRONMENT, LUDO_MATCHMAKING_LOCK, () =>
      expireTicket(store, ENVIRONMENT, ticket.ticketId),
    );
    expect(during.acquired && during.value?.status).toBe("searching");
    expect(store.snapshot(ENVIRONMENT).matchmakingTickets[0].status).toBe("searching");
    // Once the sweep is done the ticket can expire.
    expect((await expireTicket(store, ENVIRONMENT, ticket.ticketId))?.status).toBe("expired");
  });
});

describe("bot-fill of a group", () => {
  it("fills as soon as any ticket of the group is due, not only the oldest", async () => {
    // Find two subjects whose jittered waits differ enough that the newer ticket is due first.
    const probe = new InMemoryLudoStore();
    const candidates: { subject: string; waitMs: number }[] = [];
    for (let i = 0; i < 60; i += 1) {
      const subject = `uid-probe-${i}`;
      const ticket = await ticketFor(probe, subject, 3, `probe-${i}`);
      const readyAt = ludoBotFillReadyAtMs(ticket);
      candidates.push({ subject, waitMs: (readyAt ?? 0) - Date.parse(ticket.createdAt) });
    }
    const slow = candidates.reduce((a, b) => (b.waitMs > a.waitMs ? b : a));
    const fast = candidates.reduce((a, b) => (b.waitMs < a.waitMs ? b : a));
    expect(slow.waitMs - fast.waitMs).toBeGreaterThan(4_000);

    const store = new InMemoryLudoStore();
    const older = await ticketFor(store, slow.subject, 3, `probe-${candidates.indexOf(slow)}`);
    const newer = await ticketFor(store, fast.subject, 3, `probe-${candidates.indexOf(fast)}`);
    const now = Date.now();
    // The older ticket is one second short of its wait; the newer one is past its own.
    await setTicketTimes(store, older.ticketId, { createdAt: now - slow.waitMs + 1_000 });
    await setTicketTimes(store, newer.ticketId, { createdAt: now - fast.waitMs - 1_000 });
    expect(
      Date.parse(
        (await getTicket(store, ENVIRONMENT, slow.subject, older.ticketId)).ticket.createdAt,
      ),
    ).toBeLessThan(
      Date.parse(
        (await getTicket(store, ENVIRONMENT, fast.subject, newer.ticketId)).ticket.createdAt,
      ),
    );

    const result = await sweepMatchmaking(store, ENVIRONMENT);
    expect(result.botFilled).toBe(1);
    expect(store.snapshot(ENVIRONMENT).matches).toHaveLength(1);
  });
});
