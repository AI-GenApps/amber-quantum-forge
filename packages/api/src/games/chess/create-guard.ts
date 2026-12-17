import type { KeyedWindowLimiter } from "../match/rate-limit";
import type { ChessMatchRecord } from "./contracts";
import { ChessError } from "./errors";
import type { CreateGuard } from "./lobby";
import type { OpCtx } from "./match-ops";
import type { ChessTx } from "./store";

/// What a create of a ticket or room needs once it is known not to be a replay of an earlier
/// create (`lobby.ts` calls the guard after its idempotency lookup): the per-player rate budget
/// and live caps.

export interface CreateGuardDeps {
  kind: "ticket" | "room";
  uid: string;
  limiter: KeyedWindowLimiter;
  now: () => number;
  /** Brings one running match up to the transaction's time (a bot reply, a timeout). */
  settle: (tx: ChessTx, ctx: OpCtx, match: ChessMatchRecord) => Promise<unknown>;
}

export function makeCreateGuard(deps: CreateGuardDeps): CreateGuard {
  const { kind, uid, limiter } = deps;
  return {
    admit: () => {
      const key = `${kind}:${uid}`;
      const nowMs = deps.now();
      if (limiter.take(key, nowMs)) return;
      const retryAfterSeconds = limiter.retryAfterSeconds(key, nowMs);
      throw new ChessError(
        429,
        "chess_rate_limited",
        `Too many ${kind}s created; try again in ${retryAfterSeconds} s`,
        { retryAfterSeconds },
      );
    },
    settleActive: async (tx, ctx) => {
      // Re-read each match under its row lock before a possible timeout or bot reply.
      for (const listed of await tx.listActiveMatchesFor(uid, 20)) {
        const match = (await tx.getMatch(listed.id)) ?? listed;
        await deps.settle(tx, ctx, match);
      }
    },
  };
}
