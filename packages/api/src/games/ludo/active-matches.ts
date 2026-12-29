/// `GET /:environment/matches/active` (ludo-e2e r6 S10): the caller's own
/// live matches, so a relaunched app can offer "Resume match" instead of
/// stranding a seat (which, on a coin table, then forfeits its stake).
///
/// One narrow read: `ludoSeatedMatchesScope` loads only the match and player
/// rows of matches the caller is seated in (through the `ludo_players`
/// subject index), never events, commands or other players' matches. The
/// coin tier comes from the economy store's escrow row, one lookup per live
/// match (normally zero or one). Read-only: no lazy bot turn or timeout is
/// applied here, so `your_turn` reflects the stored row; the board's first
/// state poll applies anything due.
import type { Context, Hono } from "hono";
import { isGameEnvironment } from "../validation";
import type { LudoEnvironment, LudoMode, LudoSession } from "./contracts";
import type { LudoCoinTableTier } from "./economy-config";
import type { LudoEconomyStore } from "./economy-store";
import { asLudoError, LudoError } from "./errors";
import { tablesEnabled } from "./friends-table-routes";
import type { LudoRouteDependencies } from "./routes-types";
import { rosterPersonas, seatPublicId } from "./seat-identity";
import { type LudoMatchRow, type LudoStore, ludoSeatedMatchesScope } from "./store";
import { LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

/** Match statuses a player can still get back into. */
const LUDO_RESUMABLE_STATUSES = ["waiting", "active"] as const;

/** One seat as the resume list shows it: no uid, no bot flag (`bot-policy.md`, "Wire and privacy"). */
interface LudoActiveMatchSeat {
  seat: number;
  /** Opaque per-match seat id. */
  seatId: string;
  displayName: string | null;
  avatarId: string | null;
  forfeited: boolean;
}

export interface LudoActiveMatchSummary {
  matchId: string;
  mode: LudoMode;
  /** How the match was formed (`room` or `matchmaking` picks the client's flow). */
  friendTableId?: string;
  origin: LudoMatchRow["matchOrigin"];
  status: (typeof LUDO_RESUMABLE_STATUSES)[number];
  seatCount: number;
  yourSeat: number;
  seats: LudoActiveMatchSeat[];
  coinTier: LudoCoinTableTier | null;
  yourTurn: boolean;
  turnDeadlineAt: string | null;
  updatedAt: string;
}

/**
 * The caller's `waiting`/`active` matches in which they hold a seat that is
 * not forfeited, newest first.
 */
export async function listActiveMatches(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  economyStore?: LudoEconomyStore,
): Promise<LudoActiveMatchSummary[]> {
  const summaries = await store.read(
    environment,
    async (state) => {
      const result: LudoActiveMatchSummary[] = [];
      for (const row of state.matches) {
        if (row.status !== "waiting" && row.status !== "active") continue;
        const players = state.players
          .filter((p) => p.matchId === row.matchId)
          .sort((a, b) => a.seat - b.seat);
        const personas = rosterPersonas(players);
        const own = players.find((p) => p.subject === subject);
        if (!own || own.missCount >= LUDO_FORFEIT_MISS_THRESHOLD) continue;
        result.push({
          matchId: row.matchId,
          mode: row.mode,
          ...(row.friendTableId ? { friendTableId: row.friendTableId } : {}),
          origin: row.matchOrigin,
          status: row.status as LudoActiveMatchSummary["status"],
          seatCount: row.seatCount,
          yourSeat: own.seat,
          seats: players.map((p) => ({
            seat: p.seat,
            seatId: seatPublicId(row.matchId, p.seat),
            displayName: personas.get(p.seat)?.name ?? null,
            avatarId: personas.get(p.seat)?.avatarId ?? null,
            forfeited: p.missCount >= LUDO_FORFEIT_MISS_THRESHOLD,
          })),
          coinTier: null,
          yourTurn: row.status === "active" && row.currentTurnSeat === own.seat,
          turnDeadlineAt: row.turnDeadlineAt,
          updatedAt: row.updatedAt,
        });
      }
      return result;
    },
    ludoSeatedMatchesScope(subject, LUDO_RESUMABLE_STATUSES),
  );
  if (economyStore) {
    await Promise.all(
      summaries.map(async (summary) => {
        if (summary.friendTableId) return;
        const escrow = await economyStore.getEscrow(environment, summary.matchId);
        summary.coinTier = escrow?.tier ?? null;
      }),
    );
  }
  return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Wire (snake_case) shape of one summary. */
function activeMatchToWire(summary: LudoActiveMatchSummary) {
  return {
    match_id: summary.matchId,
    mode: summary.mode,
    ...(summary.friendTableId ? { friend_table_id: summary.friendTableId } : {}),
    origin: summary.origin,
    status: summary.status,
    seat_count: summary.seatCount,
    your_seat: summary.yourSeat,
    seats: summary.seats.map((s) => ({
      seat: s.seat,
      seat_id: s.seatId,
      display_name: s.displayName,
      avatar_id: s.avatarId,
      forfeited: s.forfeited,
    })),
    coin_tier: summary.coinTier,
    your_turn: summary.yourTurn,
    turn_deadline_at: summary.turnDeadlineAt,
    updated_at: summary.updatedAt,
  };
}

type AuthResult = { ok: true; session: LudoSession } | { ok: false; response: Response };

type AuthenticateGameToken = (
  c: Context,
  dependencies: LudoRouteDependencies,
  environment: LudoEnvironment,
) => Promise<AuthResult>;

/**
 * Registers `GET /:environment/matches/active`. Must be registered before
 * `GET /:environment/matches/:matchId`, which would otherwise take `active`
 * for a match id.
 */
export function registerLudoActiveMatchRoutes(
  routes: Hono,
  dependencies: LudoRouteDependencies,
  economyStore: LudoEconomyStore,
  authenticateGameToken: AuthenticateGameToken,
): void {
  routes.get("/:environment/matches/active", async (c) => {
    const environment = c.req.param("environment");
    if (!isGameEnvironment(environment)) {
      const error = new LudoError(
        400,
        "ludo_invalid_environment",
        "Environment must be debug, staging or production",
      );
      return c.json(error.response(), error.status);
    }
    const auth = await authenticateGameToken(c, dependencies, environment);
    if (!auth.ok) return auth.response;
    try {
      const matches = await listActiveMatches(
        dependencies.store,
        environment,
        auth.session.subject,
        economyStore,
      );
      return c.json(
        {
          matches: matches.map(activeMatchToWire),
          ...(tablesEnabled() ? { friends_table: true } : {}),
        },
        200,
      );
    } catch (cause) {
      const error = asLudoError(cause);
      return c.json(error.response(), error.status);
    }
  });
}
