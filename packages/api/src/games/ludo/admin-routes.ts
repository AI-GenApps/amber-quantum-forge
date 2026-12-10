/// DEBUG/STAGING-ONLY admin routes for end-to-end testing the Ludo backend,
/// mounted under `/games/ludo/:environment/admin/*` (served at
/// `/api/games/ludo/:env/admin/*`). Documented in
/// `docs-internal/gaming/ludo-debug-admin-api.md`.
///
///   POST /admin/matches/:matchId/dice         queue scripted dice (debug-dice.ts)
///   POST /admin/wallet/grant                  credit coins/diamonds via the ledger
///   POST /admin/matches/:matchId/expire-turn  force the current turn to time out
///   POST /admin/matches/:matchId/surrender    forfeit a seat without its player token
///   GET  /admin/matches/:matchId              read-only match state (no seat needed)
///
/// This is a privileged surface on a live backend, so every request runs the
/// same guard, in this order:
///
///   1. `environment === "production"` (or anything that is not a game
///      environment, or `LUDO_DEBUG_ADMIN_ENABLED=false`) -> the app's normal
///      404, before authentication is even looked at, so the routes are
///      indistinguishable from not existing.
///   2. `Authorization: Bearer <API access token>` verified with
///      `verifyApiToken` -> 401 otherwise.
///   3. The token's uid must carry the scoped Firebase claim
///      `ludo_debug_admin: true` or be a platform admin (`admin-auth.ts`)
///      -> 403 otherwise.
///   4. Strict body/param validation -> 400.
///
/// Every successful action writes one structured `console.info` line
/// (`ludo_debug_admin_action`) with the admin uid, action and target. The match
/// read is strictly read-only: no lazy timeout, bot step or any other mutation.
import { randomUUID } from "node:crypto";
import type { Context, Hono } from "hono";
import { verifyApiToken } from "../../routes/auth-tokens";
import { isGameEnvironment } from "../validation";
import { FirebaseClaimAdminAuthorizer } from "./admin-auth";
import { settleCoinStakeMatch } from "./coin-stake";
import type { LudoEnvironment } from "./contracts";
import {
  enqueueScriptedDice,
  LUDO_DEBUG_DICE_MAX_QUEUE_LENGTH,
  LUDO_DEBUG_DICE_MAX_VALUES_PER_REQUEST,
  peekScriptedDice,
} from "./debug-dice";
import type { LudoEconomyStore } from "./economy-store";
import { LUDO_MAX_SEATS } from "./engine";
import {
  asLudoError,
  LudoError,
  LudoMatchNotFoundError,
  LudoTimeoutNotElapsedError,
  LudoWrongPhaseError,
} from "./errors";
import { publicStateFor, publishMatchView } from "./match-view";
import type { MatchViewPublisher } from "./match-view-publisher";
import type { LudoRouteDependencies } from "./routes-types";
import { applyLazyTimeout } from "./sweep";
import { applySurrenderInState } from "./timeout";
import { toWireMatchState } from "./wire";

export const LUDO_DEBUG_GRANT_MAX_COINS = 1_000_000;
export const LUDO_DEBUG_GRANT_MAX_DIAMONDS = 100_000;

const MATCH_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const SUBJECT_PATTERN = /^[A-Za-z0-9:_.@-]{1,128}$/;

type Validated<T> = { ok: true; value: T } | { ok: false; message: string };

function invalid(message: string): LudoError {
  return new LudoError(400, "ludo_invalid_command", message);
}

function errorResponse(c: Context, error: LudoError): Response {
  return c.json(error.response(), error.status);
}

/** Whether the admin surface exists at all for `environment`. */
function adminSurfaceAvailable(environment: string): environment is LudoEnvironment {
  if (!isGameEnvironment(environment) || environment === "production") return false;
  return (process.env.LUDO_DEBUG_ADMIN_ENABLED ?? "").trim().toLowerCase() !== "false";
}

function logAdminAction(action: string, uid: string, fields: Record<string, unknown>): void {
  console.info(JSON.stringify({ event: "ludo_debug_admin_action", action, uid, ...fields }));
}

async function readStrictJsonObject(c: Context): Promise<Validated<Record<string, unknown>>> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return { ok: false, message: "Request body must be valid JSON" };
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, message: "Request body must be a JSON object" };
  }
  return { ok: true, value: body as Record<string, unknown> };
}

function rejectUnknownKeys(
  body: Record<string, unknown>,
  allowed: readonly string[],
): string | null {
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  return unknown.length > 0 ? `Unknown field(s): ${unknown.join(", ")}` : null;
}

export function parseDiceRequest(body: Record<string, unknown>): Validated<number[]> {
  const unknownKeys = rejectUnknownKeys(body, ["values"]);
  if (unknownKeys) return { ok: false, message: unknownKeys };
  const values = body.values;
  if (!Array.isArray(values) || values.length < 1) {
    return { ok: false, message: "values must be a non-empty array of integers 1..6" };
  }
  if (values.length > LUDO_DEBUG_DICE_MAX_VALUES_PER_REQUEST) {
    return {
      ok: false,
      message: `values may contain at most ${LUDO_DEBUG_DICE_MAX_VALUES_PER_REQUEST} entries`,
    };
  }
  for (const value of values) {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 6) {
      return { ok: false, message: "values must be a non-empty array of integers 1..6" };
    }
  }
  return { ok: true, value: values as number[] };
}

export function parseSurrenderRequest(body: Record<string, unknown>): Validated<{ seat: number }> {
  const unknownKeys = rejectUnknownKeys(body, ["seat"]);
  if (unknownKeys) return { ok: false, message: unknownKeys };
  const seat = body.seat;
  if (typeof seat !== "number" || !Number.isInteger(seat) || seat < 0 || seat >= LUDO_MAX_SEATS) {
    return { ok: false, message: `seat must be an integer 0..${LUDO_MAX_SEATS - 1}` };
  }
  return { ok: true, value: { seat } };
}

export interface LudoGrantRequest {
  subject: string;
  coins: number;
  diamonds: number;
}

function parseGrantAmount(value: unknown, field: string, max: number): Validated<number> {
  if (value === undefined) return { ok: true, value: 0 };
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > max) {
    return { ok: false, message: `${field} must be an integer between 0 and ${max}` };
  }
  return { ok: true, value };
}

export function parseGrantRequest(body: Record<string, unknown>): Validated<LudoGrantRequest> {
  const unknownKeys = rejectUnknownKeys(body, ["subject", "coins", "diamonds"]);
  if (unknownKeys) return { ok: false, message: unknownKeys };
  const subject = body.subject;
  if (typeof subject !== "string" || !SUBJECT_PATTERN.test(subject)) {
    return { ok: false, message: "subject must be a non-empty identifier string (max 128 chars)" };
  }
  if (body.coins === undefined && body.diamonds === undefined) {
    return { ok: false, message: "At least one of coins or diamonds is required" };
  }
  const coins = parseGrantAmount(body.coins, "coins", LUDO_DEBUG_GRANT_MAX_COINS);
  if (!coins.ok) return coins;
  const diamonds = parseGrantAmount(body.diamonds, "diamonds", LUDO_DEBUG_GRANT_MAX_DIAMONDS);
  if (!diamonds.ok) return diamonds;
  return { ok: true, value: { subject, coins: coins.value, diamonds: diamonds.value } };
}

export function registerLudoAdminRoutes(
  routes: Hono,
  dependencies: LudoRouteDependencies,
  economyStore: LudoEconomyStore,
  matchViewPublisher: MatchViewPublisher,
): void {
  const authorizer = dependencies.adminAuthorizer ?? new FirebaseClaimAdminAuthorizer();

  type Guard =
    | { ok: true; environment: LudoEnvironment; uid: string }
    | { ok: false; response: Response };

  async function guard(c: Context): Promise<Guard> {
    const environment = c.req.param("environment") ?? "";
    if (!adminSurfaceAvailable(environment)) return { ok: false, response: await c.notFound() };
    const verification = await verifyApiToken(c.req.header("Authorization"));
    if (!verification.ok) {
      return {
        ok: false,
        response: errorResponse(
          c,
          new LudoError(
            401,
            "ludo_authentication_required",
            "A valid API access token is required",
          ),
        ),
      };
    }
    const uid = verification.payload.sub;
    if (typeof uid !== "string" || !(await authorizer.isAdmin(uid))) {
      return {
        ok: false,
        response: errorResponse(
          c,
          new LudoError(403, "ludo_forbidden_role", "Admin access is required"),
        ),
      };
    }
    return { ok: true, environment, uid };
  }

  function matchIdParam(c: Context): string {
    const matchId = c.req.param("matchId") ?? "";
    if (!MATCH_ID_PATTERN.test(matchId)) throw invalid("matchId is not a valid match id");
    return matchId;
  }

  routes.post("/:environment/admin/matches/:matchId/dice", async (c) => {
    const auth = await guard(c);
    if (!auth.ok) return auth.response;
    try {
      const matchId = matchIdParam(c);
      const body = await readStrictJsonObject(c);
      if (!body.ok) throw invalid(body.message);
      const parsed = parseDiceRequest(body.value);
      if (!parsed.ok) throw invalid(parsed.message);

      const queue = await dependencies.store.transact(auth.environment, async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (!row) throw new LudoMatchNotFoundError(matchId);
        if (row.status !== "waiting" && row.status !== "active") {
          throw new LudoWrongPhaseError("The match is already over");
        }
        const pending = peekScriptedDice(state, auth.environment, matchId).length;
        if (pending + parsed.value.length > LUDO_DEBUG_DICE_MAX_QUEUE_LENGTH) {
          throw invalid(
            `The match's dice queue is limited to ${LUDO_DEBUG_DICE_MAX_QUEUE_LENGTH} values (${pending} already queued)`,
          );
        }
        return enqueueScriptedDice(
          state,
          auth.environment,
          matchId,
          parsed.value,
          new Date().toISOString(),
        );
      });
      logAdminAction("dice_queue", auth.uid, {
        environment: auth.environment,
        matchId,
        queued: parsed.value,
        queueLength: queue.length,
      });
      return c.json({ match_id: matchId, queued: parsed.value.length, queue }, 200);
    } catch (cause) {
      return errorResponse(c, asLudoError(cause));
    }
  });

  routes.post("/:environment/admin/wallet/grant", async (c) => {
    const auth = await guard(c);
    if (!auth.ok) return auth.response;
    try {
      const body = await readStrictJsonObject(c);
      if (!body.ok) throw invalid(body.message);
      const parsed = parseGrantRequest(body.value);
      if (!parsed.ok) throw invalid(parsed.message);
      const { subject, coins, diamonds } = parsed.value;

      // Credited through the same append-only ledger as every other wallet
      // change. `admin_adjustment` is the ledger's existing reason for
      // operator-initiated credits (adding a new reason would need a DB check
      // constraint migration on a live table); the source ref marks these as
      // debug grants.
      const now = new Date().toISOString();
      for (const [currency, delta] of [
        ["coins", coins],
        ["diamonds", diamonds],
      ] as const) {
        if (delta === 0) continue;
        await economyStore.appendLedgerEntry(auth.environment, {
          subject,
          currency,
          delta,
          reason: "admin_adjustment",
          sourceRef: "debug_admin_grant",
          idempotencyKey: `debug_admin_grant:${randomUUID()}`,
          now,
        });
      }
      const [balanceCoins, balanceDiamonds] = await Promise.all([
        economyStore.getBalance(auth.environment, subject, "coins"),
        economyStore.getBalance(auth.environment, subject, "diamonds"),
      ]);
      logAdminAction("wallet_grant", auth.uid, {
        environment: auth.environment,
        subject,
        coins,
        diamonds,
      });
      return c.json(
        { coins: balanceCoins, diamonds: balanceDiamonds, granted: { coins, diamonds } },
        200,
      );
    } catch (cause) {
      return errorResponse(c, asLudoError(cause));
    }
  });

  routes.post("/:environment/admin/matches/:matchId/expire-turn", async (c) => {
    const auth = await guard(c);
    if (!auth.ok) return auth.response;
    try {
      const matchId = matchIdParam(c);
      const result = await dependencies.store.transact(auth.environment, async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (!row) throw new LudoMatchNotFoundError(matchId);
        if (row.status !== "active") throw new LudoWrongPhaseError("The match is not active");
        const playerRows = state.players.filter((p) => p.matchId === matchId);
        const now = new Date().toISOString();
        const timedOutSeat = row.currentTurnSeat;
        // Force the deadline to "now", then run the exact same timeout
        // transition the lazy check / `claim_timeout` / Cron sweep use.
        row.turnDeadlineAt = now;
        if (!applyLazyTimeout(state, row, playerRows, now)) throw new LudoTimeoutNotElapsedError();
        return { matchState: publicStateFor(state, row), timedOutSeat };
      });
      const deps = { matchViewPublisher, economyStore };
      await settleCoinStakeMatch(dependencies.store, auth.environment, result.matchState, deps);
      await publishMatchView(dependencies.store, auth.environment, result.matchState, deps);
      logAdminAction("expire_turn", auth.uid, {
        environment: auth.environment,
        matchId,
        timedOutSeat: result.timedOutSeat,
      });
      return c.json({ match_state: toWireMatchState(result.matchState) }, 200);
    } catch (cause) {
      return errorResponse(c, asLudoError(cause));
    }
  });

  routes.post("/:environment/admin/matches/:matchId/surrender", async (c) => {
    const auth = await guard(c);
    if (!auth.ok) return auth.response;
    try {
      const matchId = matchIdParam(c);
      const body = await readStrictJsonObject(c);
      if (!body.ok) throw invalid(body.message);
      const parsed = parseSurrenderRequest(body.value);
      if (!parsed.ok) throw invalid(parsed.message);

      // Same transition as the player `surrender` command, but addressed by
      // seat so a harness can end any match (including matchmaking-origin
      // ones, which `expire-turn` can only bot-fill) without a player token.
      const matchState = await dependencies.store.transact(auth.environment, async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (!row) throw new LudoMatchNotFoundError(matchId);
        const playerRows = state.players.filter((p) => p.matchId === matchId);
        applySurrenderInState(state, row, playerRows, parsed.value.seat, new Date().toISOString());
        return publicStateFor(state, row);
      });
      const deps = { matchViewPublisher, economyStore };
      await settleCoinStakeMatch(dependencies.store, auth.environment, matchState, deps);
      await publishMatchView(dependencies.store, auth.environment, matchState, deps);
      logAdminAction("surrender", auth.uid, {
        environment: auth.environment,
        matchId,
        seat: parsed.value.seat,
      });
      return c.json({ match_state: toWireMatchState(matchState) }, 200);
    } catch (cause) {
      return errorResponse(c, asLudoError(cause));
    }
  });

  routes.get("/:environment/admin/matches/:matchId", async (c) => {
    const auth = await guard(c);
    if (!auth.ok) return auth.response;
    try {
      const matchId = matchIdParam(c);
      // Plain read: unlike `GET /matches/:id` this applies no lazy timeout or
      // bot turns and needs no seat, so an admin can inspect any match.
      const matchState = await dependencies.store.read(auth.environment, async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (!row) throw new LudoMatchNotFoundError(matchId);
        return publicStateFor(state, row);
      });
      logAdminAction("match_read", auth.uid, { environment: auth.environment, matchId });
      return c.json({ match_state: toWireMatchState(matchState) }, 200);
    } catch (cause) {
      return errorResponse(c, asLudoError(cause));
    }
  });
}
