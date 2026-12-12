#!/usr/bin/env bun
import { flagString, parseArgs, UsageError } from "../ludo-admin/args";
import {
  adminCommand,
  createRoomCommand,
  deleteCommand,
  joinCommand,
  playCommand,
  playerCommand,
  statusCommand,
} from "./commands";
import { type Ctx, createContext } from "./context";
import { ChessApiError } from "./http";

const HELP = `Chess admin CLI: plays online chess as an admin-minted test player (chess-test:<handle>)
against the live backend, e.g. opposite a real person on a phone.

Usage: bun run chess-admin -- <command> [options]

  player <handle> [--nickname <n>] [--json]     create/reuse the test player, cache its tokens
  create-room --as <h> [--time 10+0|untimed] [--color white|black|random] [--rated] [--wait|--play]
                                                 prints the room code; --wait blocks until a guest
                                                 joins (prints the match id), --play then plays it
  join <roomCode> --as <h> [--play]             join a room (e.g. one made in the phone app)
  play <matchId> --as <h> | play --room <code> --as <h>
       [--strategy random|ai] [--persona pip|odette|ravi|ingrid|cordelia]
       [--think <ms>] [--max-minutes <m>]        keep making legal moves over the realtime socket
                                                 until the game ends; prints each move and the result
  delete --as <h>                               delete the test player's chess account (in-app deletion
                                                 endpoint): active games are resigned, history shows
                                                 "Deleted player"; its cached tokens are forgotten
  status [--as <h>]                              base URL, cached admin/players, active matches
  admin bootstrap                                one-off: create the admin user + claim (see below)

Global: --base <url> (env CHESS_ADMIN_BASE_URL; default https://mobile-games-backend.vercel.app)

Admin credential (the endpoint is admin-only; 401 without a token, 403 for non-admins):
  1. admin bootstrap, with a Firebase service account in the environment:
       FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY [, FIREBASE_PROJECT_ID]
     It signs up an anonymous Firebase user, sets the custom claim chess_debug_admin=true on it
     (never the platform 'admin' claim) and caches its refresh token in
     .agents/local/chess-admin/players.json (gitignored, mode 0600). The Firebase web API key is
     read from FIREBASE_API_KEY, VITE_FIREBASE_API_KEY, or the Ludo google-services.json.
  2. Or set CHESS_ADMIN_TOKEN to an API access token of any admin (platform admin claim,
     ADMIN_UIDS allowlist, or chess_debug_admin claim).
Server kill switch: CHESS_TEST_PLAYERS_ENABLED=false makes the endpoint answer 404.`;

export async function run(argv: readonly string[], ctx: Ctx = createContext()): Promise<void> {
  const parsed = parseArgs(argv);
  const command = parsed.positionals[0];
  if (!command || command === "help" || parsed.flags.help) {
    ctx.out(HELP);
    return;
  }
  const base = flagString(parsed, "base");
  if (base) ctx.baseUrl = base.replace(/\/+$/, "");
  switch (command) {
    case "player":
      return playerCommand(ctx, parsed);
    case "create-room":
      return createRoomCommand(ctx, parsed);
    case "join":
      return joinCommand(ctx, parsed);
    case "play":
      return playCommand(ctx, parsed);
    case "delete":
      return deleteCommand(ctx, parsed);
    case "status":
      return statusCommand(ctx, parsed);
    case "admin":
      return adminCommand(ctx, parsed);
    default:
      throw new UsageError(`Unknown command '${command}'. Run with 'help'.`);
  }
}

if (import.meta.main) {
  run(process.argv.slice(2))
    .catch((error: unknown) => {
      if (error instanceof UsageError) {
        console.error(`usage error: ${error.message}`);
        process.exitCode = 2;
      } else if (error instanceof ChessApiError || error instanceof Error) {
        console.error(`error: ${error.message}`);
        process.exitCode = 1;
      } else {
        console.error("error: unknown failure");
        process.exitCode = 1;
      }
    })
    // A finished game can leave socket timers behind; the command is done, so leave.
    .finally(() => process.exit());
}
