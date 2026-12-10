#!/usr/bin/env bun
import { adminCommand } from "./admin";
import { flagString, parseArgs, UsageError } from "./args";
import {
  matchCommand,
  parseEnv,
  playCommand,
  playerCommand,
  queueCommand,
  roomCommand,
} from "./commands";
import { type Ctx, createContext } from "./context";
import { LudoApiError } from "./http";
import {
  phoneDeeplink,
  phoneInstall,
  phoneLaunch,
  phonePlayCommand,
  phoneTerminate,
  phoneTurnCommand,
} from "./phone";
import { runSmoke } from "./smoke";

const HELP = `Ludo admin CLI: plays extra seats against the live backend through the public API.

Usage: bun run ludo:admin -- <command> [options]

  player new --name <n> | player list | player wallet <name> [--full]
  room create --as <n> [--seats 2|4] [--mode classic|quick] [--coin-tier low|mid|high|500] [--wait]
  room join <code> --as <n>
  queue --as <n> [--seats 2|4] [--mode classic|quick] [--coin-tier 500] [--timeout 120]
  match show <matchId> [--as <n> | --admin]   (no flag, --admin or --as cli-admin reads any match as cli-admin, no seat needed; a player read needs a seat in the match)
  match claim-timeout <matchId> --as <n>
  match surrender <matchId> --as <n>          (that player's seat surrenders)
  play <matchId> --as <n> [--strategy first|random|aggressive|idle] [--until end|turns:<k>]
  admin bootstrap | admin dice <matchId> <v1,v2,...> | admin grant --subject <s> --coins <n> [--diamonds <n>] | admin expire-turn <matchId> | admin surrender <matchId> --seat <n>
  phone deeplink <roomCode> | phone install | phone terminate | phone launch [--terminate-existing]
  phone turn <matchId> --observer <n> [--token <id>|--strategy first] [--seat <n>] [--settle-ms <n>] [--session <s>] | phone play <matchId> --observer <n> [--until end] [--settle-ms <n>] [--session <s>]
    (--session <s> = the open agent-device session for turn/play; defaults to agent-device's own default / AGENT_DEVICE_SESSION)
    (phone deeplink uses devicectl --payload-url with --terminate-existing, so it RESTARTS the app; phone terminate/launch also use devicectl because agent-device close fails)
    (--settle-ms = max wait for each phone action to land, default 6000)
  smoke [--mode classic|quick] [--strategy aggressive] [--verbose]

Global: --env debug|staging (default debug)  --base-url <url>`;

export async function run(argv: readonly string[], ctx: Ctx = createContext()): Promise<void> {
  const parsed = parseArgs(argv);
  const command = parsed.positionals[0];
  if (!command || command === "help" || parsed.flags.help) {
    ctx.out(HELP);
    return;
  }
  ctx.env = parseEnv(parsed);
  const baseUrl = parsed.flags["base-url"];
  if (typeof baseUrl === "string") ctx.baseUrl = baseUrl.replace(/\/+$/, "");

  switch (command) {
    case "player":
      return playerCommand(ctx, parsed);
    case "room":
      return roomCommand(ctx, parsed);
    case "queue":
      return queueCommand(ctx, parsed);
    case "match":
      return matchCommand(ctx, parsed);
    case "play":
      return playCommand(ctx, parsed);
    case "admin":
      return adminCommand(ctx, parsed);
    case "smoke":
      await runSmoke(ctx, parsed);
      return;
    case "phone": {
      const action = parsed.positionals[1];
      if (action === "deeplink") {
        const code = parsed.positionals[2];
        if (!code) throw new UsageError("<roomCode> is required");
        return phoneDeeplink(ctx, code, flagString(parsed, "session"));
      }
      if (action === "install") return phoneInstall(ctx);
      if (action === "terminate") return phoneTerminate(ctx);
      if (action === "launch")
        return phoneLaunch(ctx, parsed.flags["terminate-existing"] !== undefined);
      if (action === "turn") return phoneTurnCommand(ctx, parsed);
      if (action === "play") return phonePlayCommand(ctx, parsed);
      throw new UsageError(`Unknown phone command '${action ?? ""}'`);
    }
    default:
      throw new UsageError(`Unknown command '${command}'. Run with 'help'.`);
  }
}

if (import.meta.main) {
  run(process.argv.slice(2)).catch((error: unknown) => {
    if (error instanceof UsageError) {
      console.error(`usage error: ${error.message}`);
      process.exitCode = 2;
    } else if (error instanceof LudoApiError || error instanceof Error) {
      console.error(`error: ${error.message}`);
      process.exitCode = 1;
    } else {
      console.error("error: unknown failure");
      process.exitCode = 1;
    }
  });
}
