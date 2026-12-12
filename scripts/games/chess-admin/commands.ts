import {
  flagInt,
  flagString,
  type ParsedArgs,
  requireFlag,
  requirePositional,
  UsageError,
} from "../ludo-admin/args";
import { ChessClient, type TimeControl } from "./api";
import { adminBootstrap, provisionPlayer } from "./auth";
import type { Ctx } from "./context";
import { drive, type PlayState } from "./play";
import { parsePersona, parseStrategy } from "./strategy";

const HANDLE_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const WAIT_POLL_MS = 2_000;
const ROOM_TTL_MS = 15 * 60_000;

/** `10+0` (minutes + increment seconds), `3+2`, `0.5+0`, or `untimed`. */
export function parseTimeControl(value: string | undefined): TimeControl {
  const text = (value ?? "10+0").trim().toLowerCase();
  if (text === "untimed" || text === "0") return { baseSeconds: 0, incrementSeconds: 0 };
  const match = /^(\d+(?:\.\d+)?)(?:\+(\d+))?$/.exec(text);
  if (!match) {
    throw new UsageError(
      `--time must look like 10+0 (minutes+increment seconds) or untimed, got '${value}'`,
    );
  }
  const baseSeconds = Math.round(Number(match[1]) * 60);
  const incrementSeconds = Number(match[2] ?? 0);
  if (baseSeconds < 15 || baseSeconds > 3 * 60 * 60 || incrementSeconds > 60) {
    throw new UsageError("--time: base must be 15 s to 3 h and the increment at most 60 s");
  }
  return { baseSeconds, incrementSeconds };
}

function handleFlag(parsed: ParsedArgs, name = "as"): string {
  const handle = requireFlag(parsed, name).toLowerCase();
  if (!HANDLE_PATTERN.test(handle)) {
    throw new UsageError(`--${name} must be 1-32 characters of a-z, 0-9, _ or -, got '${handle}'`);
  }
  return handle;
}

function playOptions(ctx: Ctx, parsed: ParsedArgs) {
  return {
    strategy: parseStrategy(flagString(parsed, "strategy")),
    persona: parsePersona(flagString(parsed, "persona")),
    rng: ctx.rng,
    thinkMs: flagInt(parsed, "think") ?? 800,
    deadlineMs: (flagInt(parsed, "max-minutes") ?? 120) * 60_000,
  };
}

async function playMatch(
  ctx: Ctx,
  parsed: ParsedArgs,
  client: ChessClient,
  matchId: string,
): Promise<PlayState> {
  return drive(ctx, client, matchId, playOptions(ctx, parsed));
}

/** Polls a room until a guest joined and returns its match id. */
async function waitForMatch(ctx: Ctx, client: ChessClient, code: string): Promise<string> {
  const giveUpAt = ctx.now() + ROOM_TTL_MS;
  for (;;) {
    const room = await client.getRoom(code);
    if (room.matchId) return room.matchId;
    if (room.status !== "open")
      throw new Error(`room ${code} is ${room.status}, no match was started`);
    if (ctx.now() > giveUpAt) throw new Error(`room ${code} timed out waiting for a guest`);
    await ctx.sleep(WAIT_POLL_MS);
  }
}

export async function adminCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const action = requirePositional(parsed, 1, "bootstrap");
  if (action === "bootstrap") return adminBootstrap(ctx);
  throw new UsageError(`Unknown admin command '${action}'`);
}

export async function playerCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const handle = requirePositional(parsed, 1, "handle").toLowerCase();
  if (!HANDLE_PATTERN.test(handle)) throw new UsageError(`invalid handle '${handle}'`);
  const player = await provisionPlayer(ctx, handle, flagString(parsed, "nickname"));
  if (parsed.flags.json) {
    ctx.out(
      JSON.stringify({
        uid: player.uid,
        handle,
        nickname: player.nickname,
        baseUrl: player.baseUrl,
        accessToken: player.accessToken.token,
        refreshToken: player.refreshToken,
        accessExpiresAt: new Date(player.accessToken.expiresAt).toISOString(),
      }),
    );
    return;
  }
  ctx.out(
    `player '${handle}' uid=${player.uid} nickname='${player.nickname}' tokens cached in ${ctx.store.location} (use --json to print them)`,
  );
}

export async function createRoomCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const client = new ChessClient(ctx, handleFlag(parsed));
  const color = flagString(parsed, "color") ?? "random";
  if (color !== "white" && color !== "black" && color !== "random") {
    throw new UsageError("--color must be white, black or random");
  }
  const room = await client.createRoom(parseTimeControl(flagString(parsed, "time")), {
    rated: parsed.flags.rated === true,
    color,
  });
  ctx.out(`room ${room.code} created by ${client.handle} (host color: ${room.hostColor})`);
  if (!parsed.flags.wait && !parsed.flags.play) return;
  ctx.out("waiting for a guest to join...");
  const matchId = await waitForMatch(ctx, client, room.code);
  ctx.out(`match ${matchId} started`);
  if (parsed.flags.play) await playMatch(ctx, parsed, client, matchId);
}

export async function joinCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const code = requirePositional(parsed, 1, "roomCode").toUpperCase();
  const client = new ChessClient(ctx, handleFlag(parsed));
  const { match } = await client.joinRoom(code);
  ctx.out(
    `joined room ${code} as ${client.handle}: match ${match.id} we are ${match.yourColor} (white=${match.white.nickname}, black=${match.black.nickname}, ${match.timeControl.baseSeconds}+${match.timeControl.incrementSeconds})`,
  );
  if (parsed.flags.play) await playMatch(ctx, parsed, client, match.id);
}

export async function playCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const client = new ChessClient(ctx, handleFlag(parsed));
  const roomCode = flagString(parsed, "room");
  let matchId = parsed.positionals[1];
  if (matchId === undefined && roomCode === undefined) {
    throw new UsageError("<matchId> or --room <code> is required");
  }
  if (matchId === undefined && roomCode !== undefined) {
    ctx.out(`waiting for room ${roomCode.toUpperCase()} to have a match...`);
    matchId = await waitForMatch(ctx, client, roomCode.toUpperCase());
  }
  const state = await playMatch(ctx, parsed, client, matchId as string);
  if (state.status === "aborted") process.exitCode = 3;
}

/** Exercises `DELETE /api/games/chess/account` end to end, then forgets the cached tokens. */
export async function deleteCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const client = new ChessClient(ctx, handleFlag(parsed));
  if (!(await client.deleteAccount())) throw new Error("the server did not confirm the deletion");
  ctx.store.removePlayer(client.handle);
  ctx.out(
    `deleted the chess account of test player '${client.handle}' and forgot its cached tokens`,
  );
}

export async function statusCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  ctx.out(`base=${ctx.baseUrl} cache=${ctx.store.location}`);
  const admin = ctx.store.admin();
  ctx.out(
    ctx.env.CHESS_ADMIN_TOKEN
      ? "admin: CHESS_ADMIN_TOKEN set in the environment"
      : admin
        ? `admin: subject=${admin.subject}`
        : "admin: none (run: admin bootstrap)",
  );
  const players = ctx.store.players();
  if (players.length === 0) ctx.out("players: none (create one: player <handle>)");
  for (const player of players) {
    const left = Math.round((player.accessToken.expiresAt - ctx.now()) / 60_000);
    ctx.out(
      `player ${player.handle}\tuid=${player.uid}\tbase=${player.baseUrl}\ttoken=${left > 0 ? `${left}m left` : "expired"}`,
    );
  }
  const as = flagString(parsed, "as");
  if (as === undefined) return;
  const client = new ChessClient(ctx, handleFlag(parsed));
  const [profile, matches] = await Promise.all([client.profile(), client.active()]);
  ctx.out(
    `${client.handle}: nickname='${profile.nickname}' rating=${profile.rating} games=${profile.games}`,
  );
  if (matches.length === 0) ctx.out("no active matches");
  for (const match of matches) {
    ctx.out(
      `match ${match.id} ${match.status} seq=${match.seq} turn=${match.turn} we=${match.yourColor} ${match.white.nickname} vs ${match.black.nickname}`,
    );
  }
}
