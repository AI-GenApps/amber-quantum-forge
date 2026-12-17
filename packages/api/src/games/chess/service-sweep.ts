import type { BotFillPolicy, DeadlineKey, DeadlineRef, SubjectKind } from "@repo/match-core";
import { applyDue, type BotChooser } from "./bot-play";
import { UNTIMED_INACTIVITY_MS } from "./contracts";
import { chessMatchDeadline, chessRoomDeadline, chessTicketDeadline } from "./deadlines";
import { expireRoomIfDue, expireTicketIfDue, type LobbyEnv, pairOrFill } from "./lobby";
import type { OpCtx } from "./match-ops";
import type { ChessTx } from "./store";

/// What the server does on its own, without a request from a player: the legacy cron sweep and
/// the match service's idempotent `advance` for one due deadline (relay timer, deadline cron).

export interface SweepDeps {
  lobby: LobbyEnv;
  botFillPolicy: BotFillPolicy;
  choose: BotChooser;
}

export interface SweepResult {
  timedOut: number;
  paired: number;
  expiredTickets: number;
  expiredRooms: number;
  botFilled: number;
}

/** Backstop for matches nobody reads: timeouts, ticket pairing/bot fill/expiry, room expiry. */
export async function sweepAll(
  tx: ChessTx,
  ctx: OpCtx,
  deps: SweepDeps,
  limit: number,
): Promise<SweepResult> {
  let timedOut = 0;
  const due = [
    ...(await tx.listDueMatches(ctx.now, limit)),
    ...(await tx.listInactiveUntimedMatches(
      new Date(ctx.now.getTime() - UNTIMED_INACTIVITY_MS),
      limit,
    )),
  ];
  const seen = new Set<string>();
  for (const listed of due) {
    if (seen.has(listed.id)) continue;
    seen.add(listed.id);
    const locked = await tx.getMatch(listed.id);
    if (locked && (await applyDue(tx, ctx, locked, deps.choose)).timedOut) timedOut++;
  }
  let paired = 0;
  let botFilled = 0;
  let expiredTickets = 0;
  for (const waiting of await tx.listAllWaitingTickets(limit)) {
    const current = await tx.getTicket(waiting.id);
    if (current?.status !== "waiting") continue;
    const live = await expireTicketIfDue(tx, ctx, current);
    if (live.status === "expired") {
      expiredTickets++;
      continue;
    }
    const outcome = await pairOrFill(tx, ctx, deps.lobby, live, deps.botFillPolicy);
    if (outcome.botFilled) botFilled++;
    else if (outcome.ticket.status === "matched") paired++;
  }
  let expiredRooms = 0;
  for (const room of await tx.listExpiredRooms(ctx.now, limit)) {
    await expireRoomIfDue(tx, ctx, room);
    expiredRooms++;
  }
  return { timedOut, paired, expiredTickets, expiredRooms, botFilled };
}

export interface AdvanceOutcome {
  /** The deadline to arm next, or `null` when the subject needs none. */
  next: DeadlineRef | null;
  /** Who acted: the bot when it played a move, else a person (a missed turn, a timer). */
  subjectKind: SubjectKind;
}

/**
 * Idempotent advance for one deadline: an early or repeated call finds nothing due and only
 * reports the next deadline.
 */
export async function advanceSubject(
  tx: ChessTx,
  ctx: OpCtx,
  deps: SweepDeps,
  key: DeadlineKey,
): Promise<AdvanceOutcome> {
  const nowMs = ctx.now.getTime();
  switch (key.kind) {
    case "match": {
      const match = await tx.getMatch(key.id);
      if (!match) return { next: null, subjectKind: "human" };
      const { botMoved } = await applyDue(tx, ctx, match, deps.choose);
      return { next: chessMatchDeadline(match), subjectKind: botMoved ? "bot" : "human" };
    }
    case "ticket": {
      const ticket = await tx.getTicket(key.id);
      if (ticket?.status !== "waiting") return { next: null, subjectKind: "human" };
      const live = await expireTicketIfDue(tx, ctx, ticket);
      if (live.status !== "waiting") return { next: null, subjectKind: "human" };
      const { ticket: after } = await pairOrFill(tx, ctx, deps.lobby, live, deps.botFillPolicy);
      return { next: chessTicketDeadline(after, nowMs, deps.botFillPolicy), subjectKind: "human" };
    }
    case "room": {
      const room = await tx.getRoom(key.id);
      if (!room) return { next: null, subjectKind: "human" };
      return {
        next: chessRoomDeadline(await expireRoomIfDue(tx, ctx, room)),
        subjectKind: "human",
      };
    }
  }
}
