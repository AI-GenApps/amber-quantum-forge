import type { DeadlineKey, MatchTelemetry, RelayPublishFrame } from "@repo/match-core";
import { expect, it } from "vitest";
import { AdvanceRegistry } from "./advance-registry";
import type { DeadlineStore } from "./deadline-store";
import type { ReferenceGame, ReferenceMatchView } from "./reference-game";
import { ReferenceGameError } from "./reference-game";
import { sweepDeadlines } from "./sweep";

/// Scenarios shared by the in-memory run (`reference-game.test.ts`, always) and the PostgreSQL run
/// (`reference-game-postgres.test.ts`, skipped without a database). They prove the generic path:
/// ticket -> match -> bot fill -> turns -> timeout -> end, with the policies from match-core.

type ReferenceGamePort = Pick<
  ReferenceGame<unknown>,
  | "advance"
  | "authorizeRelay"
  | "cancelTicket"
  | "createTicket"
  | "getMatch"
  | "gameId"
  | "play"
  | "ticketView"
>;

interface TelemetryRow {
  event: string;
  subjectKind: string;
  reason: string | null;
}

export interface ReferenceEnv {
  game: ReferenceGamePort;
  gameId: string;
  deadlines: DeadlineStore;
  telemetry: MatchTelemetry<never>;
  telemetryFor(filter: { matchId?: string; ticketId?: string }): Promise<TelemetryRow[]>;
  frames: RelayPublishFrame[];
  now(): number;
  setNow(ms: number): void;
  /** A subject id unique to this run, so shared databases do not collide. */
  subject(label: string): string;
  /** Run the scenarios that need real row locking (PostgreSQL only). */
  concurrent: boolean;
}

const cmd = (() => {
  let n = 0;
  return () => {
    n += 1;
    return `command-${n.toString().padStart(6, "0")}`;
  };
})();

/** What the relay does when a timer fires: call the advance handler, then store the next deadline. */
async function fire(env: ReferenceEnv, key: DeadlineKey): Promise<void> {
  const row = await env.deadlines.find(key);
  if (!row) throw new Error(`no deadline for ${key.kind} ${key.id}`);
  env.setNow(Math.max(env.now(), Date.parse(row.dueAt)));
  const outcome = await env.game.advance(
    { ...key, version: row.version },
    new Date(env.now()).toISOString(),
  );
  if (outcome.next !== undefined) await env.deadlines.apply(key, outcome.next, row.version);
}

const matchKey = (env: ReferenceEnv, id: string): DeadlineKey => ({
  gameId: env.gameId,
  kind: "match",
  id,
});
const ticketKey = (env: ReferenceEnv, id: string): DeadlineKey => ({
  gameId: env.gameId,
  kind: "ticket",
  id,
});

async function matchedPair(
  env: ReferenceEnv,
  options: { rated?: boolean; allowBots?: boolean } = {},
) {
  const a = env.subject("a");
  const b = env.subject("b");
  await env.game.createTicket(a, { rating: 1000, ...options });
  const second = await env.game.createTicket(b, { rating: 1000, ...options });
  expect(second.status).toBe("matched");
  const matchId = second.matchId as string;
  const viewA = await env.game.getMatch(a, matchId);
  const viewB = await env.game.getMatch(b, matchId);
  const bySeat = new Map<number, string>([
    [viewA.yourSeat, a],
    [viewB.yourSeat, b],
  ]);
  return { a, b, matchId, viewA, viewB, bySeat };
}

const names = (rows: TelemetryRow[]) => rows.map((row) => row.event);

export function registerReferenceScenarios(makeEnv: () => ReferenceEnv): void {
  it("pairs two humans and plays to a completed match", async () => {
    const env = makeEnv();
    const { matchId, viewA, viewB, bySeat } = await matchedPair(env);
    expect(viewA.yourSeat).not.toBe(viewB.yourSeat);
    expect(viewA.status).toBe("active");
    expect(viewA.turnSeat).toBe(0);
    expect(await env.deadlines.find(matchKey(env, matchId))).toMatchObject({ kind: "match" });

    let view: ReferenceMatchView = viewA;
    for (let move = 0; move < 4; move++) {
      const mover = bySeat.get(view.turnSeat as number) as string;
      view = await env.game.play(mover, matchId, { commandId: cmd(), amount: 3 });
    }
    expect(view).toMatchObject({ status: "finished", winnerSeat: 1, endReason: "completed" });
    expect(view.turnSeat).toBeNull();
    expect(await env.deadlines.find(matchKey(env, matchId))).toBeNull();

    const events = names(await env.telemetryFor({ matchId }));
    expect(events.filter((event) => event === "matched")).toHaveLength(2);
    expect(events).toContain("match_started");
    expect(
      (await env.telemetryFor({ matchId })).find((r) => r.event === "match_ended"),
    ).toMatchObject({
      reason: "completed",
      subjectKind: "human",
    });
    expect(env.frames.filter((frame) => frame.matchId === matchId).length).toBeGreaterThanOrEqual(
      5,
    );
    expect(await env.game.getMatch(bySeat.get(0) as string, matchId)).toMatchObject({
      status: "finished",
    });
  });

  it("never exposes uids or a bot marker to clients", async () => {
    const env = makeEnv();
    const a = env.subject("a");
    const ticket = await env.game.createTicket(a, { allowBots: true, rating: 1200 });
    const row = await env.deadlines.find(ticketKey(env, ticket.ticketId));
    env.setNow(Date.parse(row?.dueAt as string));
    await fire(env, ticketKey(env, ticket.ticketId));
    const matchId = (await env.game.ticketView(ticket.ticketId)).matchId as string;
    const view = await env.game.getMatch(a, matchId);
    const wire = JSON.stringify(view).toLowerCase();
    expect(wire).not.toContain(a.toLowerCase());
    expect(wire).not.toContain("bot");
    expect(wire).not.toContain("subject");
    const opponent = view.seats.find((seat) => seat.seat !== view.yourSeat);
    expect(opponent?.name).toBeTruthy();
    expect(opponent?.avatarId).toBeTruthy();
    expect(Math.abs((opponent?.rating ?? 0) - 1200)).toBeLessThanOrEqual(60);
    for (const frame of env.frames) {
      expect(JSON.stringify(frame).toLowerCase()).not.toContain("bot");
    }
  });

  it("fills with a bot after the jittered wait, then plays the match out", async () => {
    const env = makeEnv();
    const start = env.now();
    const a = env.subject("a");
    const ticket = await env.game.createTicket(a, { allowBots: true, rating: 1000 });
    expect(ticket.status).toBe("searching");
    const key = ticketKey(env, ticket.ticketId);
    const due = await env.deadlines.find(key);
    const waitMs = Date.parse(due?.dueAt as string) - start;
    expect(waitMs).toBeGreaterThanOrEqual(15_000);
    expect(waitMs).toBeLessThanOrEqual(28_000);

    // An early wake-up (a repeated or premature timer) changes nothing.
    env.setNow(start + 5_000);
    const early = await env.game.advance(
      { ...key, version: due?.version ?? 0 },
      new Date(env.now()).toISOString(),
    );
    expect(early.next).not.toBeNull();
    expect((await env.game.ticketView(ticket.ticketId)).status).toBe("searching");

    await fire(env, key);
    const filled = await env.game.ticketView(ticket.ticketId);
    expect(filled.status).toBe("matched");
    const matchId = filled.matchId as string;
    expect(await env.deadlines.find(key)).toBeNull();
    const rows = await env.telemetryFor({ matchId });
    expect(rows.find((row) => row.event === "bot_filled")).toMatchObject({ subjectKind: "bot" });

    let view = await env.game.getMatch(a, matchId);
    for (let guard = 0; view.status === "active" && guard < 40; guard++) {
      if (view.turnSeat === view.yourSeat) {
        view = await env.game.play(a, matchId, { commandId: cmd(), amount: 2 });
      } else {
        await fire(env, matchKey(env, matchId));
        view = await env.game.getMatch(a, matchId);
      }
    }
    expect(view).toMatchObject({ status: "finished", endReason: "completed" });
    expect(await env.deadlines.find(matchKey(env, matchId))).toBeNull();
    const ended = (await env.telemetryFor({ matchId })).filter(
      (row) => row.event === "match_ended",
    );
    expect(ended).toHaveLength(1);
  });

  it("never bot-fills a rated or staked ticket: it expires instead", async () => {
    const env = makeEnv();
    const start = env.now();
    const rated = await env.game.createTicket(env.subject("rated"), {
      allowBots: true,
      rated: true,
    });
    const staked = await env.game.createTicket(env.subject("staked"), {
      allowBots: true,
      staked: true,
    });
    for (const ticket of [rated, staked]) {
      const key = ticketKey(env, ticket.ticketId);
      const row = await env.deadlines.find(key);
      // The only deadline is the ticket's expiry (no bot-fill moment is scheduled).
      expect(Date.parse(row?.dueAt as string) - start).toBe(120_000);
      await fire(env, key);
      expect((await env.game.ticketView(ticket.ticketId)).status).toBe("expired");
      expect(await env.deadlines.find(key)).toBeNull();
      const rows = await env.telemetryFor({ ticketId: ticket.ticketId });
      expect(names(rows)).toEqual(["ticket_created", "ticket_expired"]);
    }
  });

  it("forfeits a seat after three consecutive missed turns when bots may not play", async () => {
    const env = makeEnv();
    const { matchId, bySeat } = await matchedPair(env, { rated: true });
    const key = matchKey(env, matchId);
    const first = bySeat.get(0) as string;
    const second = bySeat.get(1) as string;

    await fire(env, key); // seat 0 misses (1): the turn passes
    expect((await env.game.getMatch(first, matchId)).turnSeat).toBe(1);
    await env.game.play(second, matchId, { commandId: cmd(), amount: 1 });
    await fire(env, key); // seat 0 misses (2)
    await env.game.play(second, matchId, { commandId: cmd(), amount: 1 });
    expect((await env.game.getMatch(first, matchId)).status).toBe("active");
    await fire(env, key); // seat 0 misses (3): forfeit

    const view = await env.game.getMatch(second, matchId);
    expect(view).toMatchObject({ status: "finished", winnerSeat: 1, endReason: "forfeit" });
    expect(await env.deadlines.find(key)).toBeNull();
    const rows = await env.telemetryFor({ matchId });
    expect(rows.filter((row) => row.event === "turn_timeout")).toHaveLength(3);
    expect(names(rows)).not.toContain("afk_takeover");
    expect(rows.find((row) => row.event === "match_ended")).toMatchObject({ reason: "forfeit" });
  });

  it("hands an AFK seat to a bot in free play and gives it back when the player returns", async () => {
    const env = makeEnv();
    const { matchId, bySeat } = await matchedPair(env, { allowBots: true });
    const key = matchKey(env, matchId);
    const first = bySeat.get(0) as string;
    const second = bySeat.get(1) as string;

    await fire(env, key); // miss 1
    await env.game.play(second, matchId, { commandId: cmd(), amount: 1 });
    await fire(env, key); // miss 2
    await env.game.play(second, matchId, { commandId: cmd(), amount: 1 });
    await fire(env, key); // miss 3: takeover

    expect(names(await env.telemetryFor({ matchId }))).toContain("afk_takeover");
    let view = await env.game.getMatch(first, matchId);
    expect(view).toMatchObject({ status: "active", turnSeat: 0 });
    // The bot's answer is due within its think-time range, far sooner than a human turn.
    const thinkMs = Date.parse(view.turnDueAt as string) - env.now();
    expect(thinkMs).toBeLessThanOrEqual(3_500);

    await fire(env, key); // the bot plays seat 0's step
    view = await env.game.getMatch(first, matchId);
    expect(view.turnSeat).toBe(1);
    expect(view.total).toBeGreaterThan(2);
    await env.game.play(second, matchId, { commandId: cmd(), amount: 1 });

    // Seat 0's human comes back and plays: the bot lets go, so after the opponent answers the
    // next seat-0 turn is a full human turn (30 s), not a bot think time.
    view = await env.game.getMatch(first, matchId);
    expect(view).toMatchObject({ status: "active", turnSeat: 0 });
    await env.game.play(first, matchId, { commandId: cmd(), amount: 1 });
    view = await env.game.play(second, matchId, { commandId: cmd(), amount: 1 });
    expect(view).toMatchObject({ status: "active", turnSeat: 0 });
    expect(Date.parse(view.turnDueAt as string) - env.now()).toBe(30_000);
  });

  it("is idempotent: a repeated command and a repeated advance change nothing", async () => {
    const env = makeEnv();
    const { matchId, bySeat } = await matchedPair(env);
    const first = bySeat.get(0) as string;
    const id = cmd();
    const once = await env.game.play(first, matchId, { commandId: id, amount: 2 });
    const twice = await env.game.play(first, matchId, { commandId: id, amount: 2 });
    expect(twice).toEqual(once);
    expect((await env.game.getMatch(first, matchId)).total).toBe(2);

    const key = matchKey(env, matchId);
    const row = await env.deadlines.find(key);
    env.setNow(Date.parse(row?.dueAt as string));
    const nowIso = new Date(env.now()).toISOString();
    const a = await env.game.advance({ ...key, version: row?.version ?? 0 }, nowIso);
    const afterFirst = await env.game.getMatch(first, matchId);
    const b = await env.game.advance({ ...key, version: row?.version ?? 0 }, nowIso);
    const afterSecond = await env.game.getMatch(first, matchId);
    expect(afterSecond).toEqual(afterFirst);
    expect(b.next).toEqual(a.next);
  });

  it("returns the live ticket on a double tap and lets the player cancel", async () => {
    const env = makeEnv();
    const a = env.subject("a");
    const one = await env.game.createTicket(a);
    const two = await env.game.createTicket(a);
    expect(two.ticketId).toBe(one.ticketId);
    const cancelled = await env.game.cancelTicket(a);
    expect(cancelled).toMatchObject({ ticketId: one.ticketId, status: "cancelled" });
    expect(await env.deadlines.find(ticketKey(env, one.ticketId))).toBeNull();
    expect(await env.game.cancelTicket(a)).toBeNull();
    const again = await env.game.createTicket(a);
    expect(again.ticketId).not.toBe(one.ticketId);
  });

  it("rejects strangers, out-of-turn moves and bad steps", async () => {
    const env = makeEnv();
    const { matchId, bySeat } = await matchedPair(env);
    const first = bySeat.get(0) as string;
    const second = bySeat.get(1) as string;
    const code = async (promise: Promise<unknown>) =>
      promise.then(
        () => "ok",
        (error: unknown) => (error instanceof ReferenceGameError ? error.code : "other"),
      );
    expect(
      await code(env.game.play(env.subject("stranger"), matchId, { commandId: cmd(), amount: 1 })),
    ).toBe("not_a_participant");
    expect(await code(env.game.play(second, matchId, { commandId: cmd(), amount: 1 }))).toBe(
      "not_your_turn",
    );
    expect(await code(env.game.play(first, matchId, { commandId: cmd(), amount: 4 }))).toBe(
      "invalid_step",
    );
    expect(await code(env.game.play(first, matchId, { commandId: cmd(), amount: 1.5 }))).toBe(
      "invalid_step",
    );
    expect(await code(env.game.play(first, matchId, { commandId: "short", amount: 1 }))).toBe(
      "invalid_command_id",
    );
    expect(await code(env.game.getMatch(first, "missing-match"))).toBe("match_not_found");
  });

  it("issues relay access with the opaque seat id, only to participants", async () => {
    const env = makeEnv();
    const { a, matchId, viewA } = await matchedPair(env);
    const access = await env.game.authorizeRelay(a, matchId);
    expect(access).toMatchObject({ seat: viewA.yourSeat });
    expect(access?.sub).toBe(viewA.seats.find((seat) => seat.seat === viewA.yourSeat)?.seatId);
    expect(access?.sub).not.toContain(a);
    expect(await env.game.authorizeRelay(env.subject("stranger"), matchId)).toBeNull();
    expect(await env.game.authorizeRelay(a, "missing-match")).toBeNull();
  });

  it("completes a bot fill through the cron sweep fallback", async () => {
    const env = makeEnv();
    const a = env.subject("a");
    const ticket = await env.game.createTicket(a, { allowBots: true });
    const row = await env.deadlines.find(ticketKey(env, ticket.ticketId));
    env.setNow(Date.parse(row?.dueAt as string) + 6_000); // overdue by more than five seconds
    const registry = new AdvanceRegistry();
    registry.register(env.game as never);
    const result = await sweepDeadlines({
      registry,
      deadlines: env.deadlines,
      telemetry: env.telemetry,
      nowMs: env.now,
    });
    expect(result).toMatchObject({ advanced: 1, failed: 0 });
    expect((await env.game.ticketView(ticket.ticketId)).status).toBe("matched");
    const events = names(await env.telemetryFor({ ticketId: ticket.ticketId }));
    expect(events).toContain("bot_filled");
    expect(events).toContain("cron_advance");
  });

  it("pairs each searching ticket exactly once under concurrent creates", async () => {
    const env = makeEnv();
    if (!env.concurrent) return;
    const subjects = ["a", "b", "c", "d"].map((label) => env.subject(label));
    const tickets = await Promise.all(subjects.map((s) => env.game.createTicket(s)));
    const settled = await Promise.all(tickets.map((t) => env.game.ticketView(t.ticketId)));
    const matched = settled.filter((t) => t.status === "matched");
    const ids = new Set(matched.map((t) => t.matchId));
    expect(matched.length % 2).toBe(0);
    expect(matched.length).toBeGreaterThanOrEqual(2);
    expect(ids.size).toBe(matched.length / 2);
  });
}
