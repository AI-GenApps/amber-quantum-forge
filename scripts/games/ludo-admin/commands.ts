import { ADMIN_PLAYER_NAME, adminReadMatch } from "./admin";
import { type CoinTier, LudoApi, type LudoMode, parseCoinTier } from "./api";
import {
  flagInt,
  flagString,
  type ParsedArgs,
  requireFlag,
  requirePositional,
  UsageError,
} from "./args";
import { PlayerAuth, signUpPlayer } from "./auth";
import { renderMatch } from "./board";
import type { Ctx, LudoEnv } from "./context";
import { LudoApiError } from "./http";
import { drive, parseUntil } from "./play";
import { parseStrategy } from "./strategy";

export function parseEnv(parsed: ParsedArgs): LudoEnv {
  const value = flagString(parsed, "env") ?? "debug";
  if (value === "debug" || value === "staging") return value;
  throw new UsageError(
    `--env must be debug or staging, got '${value}' (production is never targeted)`,
  );
}

export function apiFor(ctx: Ctx, name: string): LudoApi {
  ctx.store.require(name);
  return new LudoApi(ctx, new PlayerAuth(ctx, name));
}

function seatsFlag(parsed: ParsedArgs): number {
  const seats = flagInt(parsed, "seats") ?? 2;
  if (seats !== 2 && seats !== 4) throw new UsageError("--seats must be 2 or 4");
  return seats;
}

function modeFlag(parsed: ParsedArgs): LudoMode {
  const mode = flagString(parsed, "mode") ?? "classic";
  if (mode !== "classic" && mode !== "quick")
    throw new UsageError("--mode must be classic or quick");
  return mode;
}

function coinTierFlag(parsed: ParsedArgs): CoinTier | undefined {
  const value = flagString(parsed, "coin-tier");
  return value === undefined ? undefined : parseCoinTier(value);
}

export async function playerCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const action = requirePositional(parsed, 1, "new|list|wallet");
  if (action === "new") {
    const name = requireFlag(parsed, "name");
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(name))
      throw new UsageError("--name must match [A-Za-z0-9_-]{1,32}");
    if (ctx.store.get(name)) throw new UsageError(`Player '${name}' already exists`);
    const player = await signUpPlayer(ctx, name);
    // Prove the full auth ladder works before reporting success.
    await new PlayerAuth(ctx, name).gameToken(ctx.env);
    ctx.out(`created player '${player.name}' subject=${player.subject} env=${ctx.env}`);
    return;
  }
  if (action === "list") {
    const players = ctx.store.list();
    if (players.length === 0) ctx.out("no players (create one: player new --name <n>)");
    for (const player of players) {
      ctx.out(
        `${player.name}\tsubject=${player.subject}\tadmin=${player.isAdmin === true}\tcreated=${player.createdAt}`,
      );
    }
    return;
  }
  if (action === "wallet") {
    const name = requirePositional(parsed, 2, "name");
    const api = apiFor(ctx, name);
    const [wallet, profile] = await Promise.all([api.wallet(), api.profile()]);
    ctx.out(
      `${name}: coins=${wallet.coins} diamonds=${wallet.diamonds} level=${profile.level} xp=${profile.xp}/${profile.xpRequiredForNextLevel}`,
    );
    if (parsed.flags.full) {
      ctx.out(`daily-reward: ${JSON.stringify(await api.dailyReward())}`);
      ctx.out(`inventory: ${JSON.stringify(await api.inventory())}`);
    }
    return;
  }
  throw new UsageError(`Unknown player command '${action}'`);
}

export async function roomCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const action = requirePositional(parsed, 1, "create|join");
  const api = apiFor(ctx, requireFlag(parsed, "as"));
  if (action === "create") {
    const created = await api.createRoom(modeFlag(parsed), seatsFlag(parsed), coinTierFlag(parsed));
    ctx.out(
      `room ${created.room.room_code} created (${created.room.mode}, ${created.room.seat_target} seats, status=${created.room.status})`,
    );
    ctx.out(`invite: ${created.invite_link}`);
    if (parsed.flags.wait) {
      const timeoutMs = (flagInt(parsed, "timeout") ?? 300) * 1000;
      const deadline = ctx.now() + timeoutMs;
      while (ctx.now() < deadline) {
        const room = await api.getRoom(created.room.room_code);
        if (room.status === "matched" && room.match_id) {
          ctx.out(`room filled: match ${room.match_id}`);
          return;
        }
        if (room.status === "expired") throw new Error("Room expired before it filled");
        await ctx.sleep(2000);
      }
      throw new Error("Timed out waiting for the room to fill");
    }
    return;
  }
  if (action === "join") {
    const code = requirePositional(parsed, 2, "roomCode").toUpperCase();
    const joined = await api.joinRoom(code);
    ctx.out(
      `joined room ${code}: match ${joined.match_state.match_id} status=${joined.match_state.status} players=${joined.match_state.players.length}`,
    );
    return;
  }
  throw new UsageError(`Unknown room command '${action}'`);
}

export async function queueCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const api = apiFor(ctx, requireFlag(parsed, "as"));
  const ticket = await api.createTicket(modeFlag(parsed), seatsFlag(parsed), coinTierFlag(parsed));
  ctx.out(`queued: ticket ${ticket.ticket_id} (${ticket.status})`);
  const deadline = ctx.now() + (flagInt(parsed, "timeout") ?? 120) * 1000;
  let current = ticket;
  while (current.status === "searching") {
    if (ctx.now() > deadline) {
      await api.cancelTicket(ticket.ticket_id).catch(() => undefined);
      throw new Error("Timed out waiting for a match; ticket cancelled");
    }
    await ctx.sleep(2000);
    current = await api.getTicket(ticket.ticket_id);
  }
  if (current.status !== "matched" || !current.matched_match_id) {
    throw new Error(`Ticket ended as ${current.status}`);
  }
  ctx.out(`matched: match ${current.matched_match_id}`);
}

export async function matchCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const action = requirePositional(parsed, 1, "show|claim-timeout|surrender");
  if (action === "show") {
    const matchId = requirePositional(parsed, 2, "matchId");
    const as = flagString(parsed, "as");
    // The player route GET /matches/:id needs a seat in the match (403 otherwise),
    // so the no-flag, --admin and --as cli-admin cases read through the admin route.
    if (parsed.flags.admin || as === undefined || as === ADMIN_PLAYER_NAME) {
      const state = await adminReadMatch(ctx, matchId);
      ctx.out(renderMatch(state, { controlledSubjects: new Set<string>() }));
      return;
    }
    const api = apiFor(ctx, as);
    let state: Awaited<ReturnType<LudoApi["getMatch"]>>;
    try {
      state = await api.getMatch(matchId);
    } catch (cause) {
      if (cause instanceof LudoApiError && cause.status === 403) {
        throw new Error(
          `${cause.message}. '${as}' has no seat in match ${matchId}; read it without a seat with: match show ${matchId} --admin`,
        );
      }
      throw cause;
    }
    ctx.out(renderMatch(state, { controlledSubjects: new Set([api.subject]) }));
    return;
  }
  if (action === "claim-timeout" || action === "surrender") {
    const matchId = requirePositional(parsed, 2, "matchId");
    const api = apiFor(ctx, requireFlag(parsed, "as"));
    const state = await api.command(matchId, {
      type: action === "surrender" ? "surrender" : "claim_timeout",
    });
    ctx.out(
      `${action} sent for ${api.subject} on match ${matchId}: status=${state.status} phase=${state.phase} winner order (seats): ${state.winner_order.join(" > ") || "-"}`,
    );
    return;
  }
  throw new UsageError(`Unknown match command '${action}' (show|claim-timeout|surrender)`);
}

export async function playCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const matchId = requirePositional(parsed, 1, "matchId");
  const api = apiFor(ctx, requireFlag(parsed, "as"));
  const strategy = parseStrategy(flagString(parsed, "strategy") ?? "first");
  const until = parseUntil(flagString(parsed, "until"));
  const result = await drive(ctx, matchId, [{ api, strategy }], {
    until,
    maxSeconds: flagInt(parsed, "max-seconds") ?? 1800,
    pollMs: 1000,
    onAction: (line) => ctx.out(line),
  });
  ctx.out(
    `stopped: ${result.reason} after ${result.actions} actions (${result.rolls} rolls), status=${result.state.status}`,
  );
  if (result.state.winner_order.length > 0)
    ctx.out(`winner order (seats): ${result.state.winner_order.join(" > ")}`);
  if (result.reason === "timeout") process.exitCode = 1;
}
