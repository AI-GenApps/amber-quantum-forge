import type { BotFillPolicy } from "@repo/match-core";
import {
  chessDeadlineKey,
  chessMatchDeadline,
  chessRoomDeadline,
  chessTicketDeadline,
} from "./deadlines";
import type { OpCtx } from "./match-ops";
import type { ChessTx } from "./store";

/// Keeps the match service's deadline rows in step with the rows a chess transaction wrote
/// (epic 33). Like Ludo's side effects, deadlines are derived from the rows rather than queued by
/// each of the many code paths that change them, so no path can forget one: `trackTouches` notes
/// which matches, tickets and rooms a request wrote, and `flushEffects` (still inside the same
/// database transaction, so the deadline and the change commit or roll back together) rereads each
/// and upserts or clears its deadline, then records the queued telemetry.

type Locator = (arg: unknown) => [keyof OpCtx["touched"], string];

const TRACKED: Record<string, Locator> = {
  insertMatch: (arg: unknown) => ["matches", (arg as { id: string }).id],
  updateMatch: (arg: unknown) => ["matches", arg as string],
  insertTicket: (arg: unknown) => ["tickets", (arg as { id: string }).id],
  updateTicket: (arg: unknown) => ["tickets", arg as string],
  insertRoom: (arg: unknown) => ["rooms", (arg as { code: string }).code],
  updateRoom: (arg: unknown) => ["rooms", arg as string],
};

/** A view of `tx` that records the ids of every match, ticket and room it writes in `ctx`. */
export function trackTouches(tx: ChessTx, ctx: OpCtx): ChessTx {
  return new Proxy(tx, {
    get(target, property) {
      const value = Reflect.get(target, property, target);
      if (typeof value !== "function") return value;
      const bound = value.bind(target) as (...args: unknown[]) => unknown;
      if (typeof property !== "string" || !Object.hasOwn(TRACKED, property)) return bound;
      const locate = TRACKED[property as string] as Locator;
      return (...args: unknown[]) => {
        const [bucket, id] = locate(args[0]);
        ctx.touched[bucket].add(id);
        return bound(...args);
      };
    },
  });
}

/** Rewrites the deadline rows of everything the request wrote, then records its telemetry. */
export async function flushEffects(
  tx: ChessTx,
  ctx: OpCtx,
  botFillPolicy: BotFillPolicy,
): Promise<void> {
  const nowMs = ctx.now.getTime();
  const settle = async (
    key: ReturnType<typeof chessDeadlineKey>,
    ref: Parameters<ChessTx["scheduleDeadline"]>[0] | null,
  ): Promise<void> => {
    if (ref) await tx.scheduleDeadline(ref);
    else await tx.clearDeadline(key);
  };
  for (const id of Array.from(ctx.touched.matches)) {
    const match = await tx.getMatch(id);
    await settle(chessDeadlineKey("match", id), match ? chessMatchDeadline(match) : null);
  }
  for (const id of Array.from(ctx.touched.tickets)) {
    const ticket = await tx.getTicket(id);
    await settle(
      chessDeadlineKey("ticket", id),
      ticket ? chessTicketDeadline(ticket, nowMs, botFillPolicy) : null,
    );
  }
  for (const code of Array.from(ctx.touched.rooms)) {
    const room = await tx.getRoom(code);
    await settle(chessDeadlineKey("room", code), room ? chessRoomDeadline(room) : null);
  }
  for (const event of ctx.telemetry) await tx.recordTelemetry(event);
}
