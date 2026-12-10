import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { LudoApi, WireMatchState } from "./api";
import {
  flagInt,
  flagString,
  type ParsedArgs,
  requireFlag,
  requirePositional,
  UsageError,
} from "./args";
import { legalMovesForSeat, toEngineState } from "./board";
import { apiFor } from "./commands";
import { type Ctx, REPO_ROOT } from "./context";
import { isMatchOver, parseUntil } from "./play";
import { chooseToken, parseStrategy, type Strategy } from "./strategy";

const DEVICE = {
  name: "W3Dev\u2019s iPhone 12",
  udid: "00008101-001829683400801E",
  team: "54GU9HH6YU",
  runnerBundle: "app.w3dev.agentdevice.runner",
} as const;

const DEBUG_APP_BUNDLE_ID = "app.w3dev.ludo.debug";

/**
 * Runs agent-device against the phone. `session` (the `--session <name>` flag)
 * is appended when set; without it agent-device uses its own default, which also
 * honours the AGENT_DEVICE_SESSION env var (inherited by the child process).
 */
async function agentDevice(ctx: Ctx, args: string[], session?: string): Promise<string> {
  const device = DEVICE;
  const result = await ctx.exec(
    "agent-device",
    [
      ...args,
      "--platform",
      "ios",
      "--device",
      device.name,
      ...(session === undefined ? [] : ["--session", session]),
    ],
    {
      env: {
        AGENT_DEVICE_IOS_TEAM_ID: device.team,
        AGENT_DEVICE_IOS_BUNDLE_ID: device.runnerBundle,
      },
    },
  );
  if (result.code !== 0) {
    throw new Error(
      `agent-device ${args[0]} failed (exit ${result.code}): ${(result.stderr || result.stdout).trim().slice(0, 300)}`,
    );
  }
  return result.stdout;
}

/** Presses a control by its accessibilityIdentifier (selector form from `agent-device help workflow`). */
async function pressIdentifier(ctx: Ctx, identifier: string, session?: string): Promise<void> {
  await agentDevice(ctx, ["press", `id="${identifier}"`], session);
}

/** Runs `xcrun devicectl <args>` against the phone and returns stdout; throws with a trimmed stderr on failure. */
async function devicectl(ctx: Ctx, args: string[], label: string): Promise<string> {
  const result = await ctx.exec("xcrun", ["devicectl", ...args, "--device", DEVICE.udid]);
  if (result.code !== 0) {
    throw new Error(
      `devicectl ${label} failed (exit ${result.code}): ${(result.stderr || result.stdout).trim().slice(0, 300)}`,
    );
  }
  return result.stdout;
}

/**
 * Opens the invite deep link with `devicectl device process launch --payload-url`.
 * `agent-device open <bundle> <url>` printed success but left the phone on the
 * lobby (cold and warm, S3), while the devicectl payload launch opens Join Room
 * prefilled. `--terminate-existing` restarts the app so the link is always
 * delivered as a cold start. `session` is accepted for backwards compatibility
 * and unused (devicectl does not use agent-device sessions).
 */
export async function phoneDeeplink(ctx: Ctx, roomCode: string, _session?: string): Promise<void> {
  const code = roomCode.toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code))
    throw new UsageError(`'${roomCode}' is not a 6-character room code`);
  const url = `w3dev-ludo://room/${code}`;
  await devicectl(
    ctx,
    [
      "device",
      "process",
      "launch",
      "--terminate-existing",
      "--payload-url",
      url,
      DEBUG_APP_BUNDLE_ID,
    ],
    "launch --payload-url",
  );
  ctx.out(`launched ${DEBUG_APP_BUNDLE_ID} with ${url} on the phone (app was restarted)`);
}

/** Relaunches the Ludo debug app; `terminateExisting` kills a running instance first. */
export async function phoneLaunch(ctx: Ctx, terminateExisting: boolean): Promise<void> {
  await devicectl(
    ctx,
    [
      "device",
      "process",
      "launch",
      ...(terminateExisting ? ["--terminate-existing"] : []),
      DEBUG_APP_BUNDLE_ID,
    ],
    "launch",
  );
  ctx.out(
    `launched ${DEBUG_APP_BUNDLE_ID}${terminateExisting ? " (terminated any running instance)" : ""}`,
  );
}

/** Pids of running processes whose executable lives inside `bundleUrl` (a `file://.../Runner.app/` URL). */
export function findAppPids(processesJson: string, bundleUrl: string): number[] {
  const parsed = JSON.parse(processesJson) as {
    result?: { runningProcesses?: { executable?: string; processIdentifier?: number }[] };
  };
  const prefix = bundleUrl.endsWith("/") ? bundleUrl : `${bundleUrl}/`;
  return (parsed.result?.runningProcesses ?? [])
    .filter((proc) => typeof proc.executable === "string" && proc.executable.startsWith(prefix))
    .map((proc) => proc.processIdentifier)
    .filter((pid): pid is number => typeof pid === "number");
}

/**
 * Terminates the Ludo debug app with devicectl (`agent-device close` fails with
 * 'Failed to terminate iOS app', S3/S10): resolve the installed Runner.app path,
 * find the running pid inside it, then `process terminate --pid`.
 */
export async function phoneTerminate(ctx: Ctx): Promise<void> {
  const appsJson = await devicectl(
    ctx,
    ["device", "info", "apps", "--bundle-id", DEBUG_APP_BUNDLE_ID, "--json-output", "-"],
    "info apps",
  );
  let bundleUrl: string | undefined;
  try {
    bundleUrl = (JSON.parse(appsJson) as { result?: { apps?: { url?: string }[] } }).result
      ?.apps?.[0]?.url;
  } catch {
    throw new Error("devicectl info apps did not return JSON");
  }
  if (!bundleUrl) throw new Error(`${DEBUG_APP_BUNDLE_ID} is not installed on the phone`);
  const processesJson = await devicectl(
    ctx,
    ["device", "info", "processes", "--json-output", "-"],
    "info processes",
  );
  let pids: number[];
  try {
    pids = findAppPids(processesJson, bundleUrl);
  } catch {
    throw new Error("devicectl info processes did not return JSON");
  }
  if (pids.length === 0) {
    ctx.out(`${DEBUG_APP_BUNDLE_ID} is not running`);
    return;
  }
  for (const pid of pids) {
    await devicectl(ctx, ["device", "process", "terminate", "--pid", String(pid)], "terminate");
    ctx.out(`terminated ${DEBUG_APP_BUNDLE_ID} (pid ${pid})`);
  }
}

export function readPubspecVersion(pubspec: string): string {
  const match = /^version:\s*([0-9][^\s+]*)/m.exec(pubspec);
  if (!match) throw new Error("Cannot read `version:` from the Ludo pubspec.yaml");
  return match[1];
}

export async function phoneInstall(ctx: Ctx): Promise<void> {
  const device = DEVICE;
  const appDir = join(REPO_ROOT, "apps-native/games/ludo");
  const version = readPubspecVersion(readFileSync(join(appDir, "pubspec.yaml"), "utf8"));
  process.env.IOS_DEVELOPMENT_TEAM ??= device.team;

  // Mirror scripts/games/cli-device.ts: regenerate the Xcode project with local signing first.
  const { requireApp } = await import("../toolchain");
  const { generateXcodeProject } = await import("../xcodegen");
  const { gameDartDefines } = await import("../cli-build");
  const game = requireApp("ludo");
  ctx.out("regenerating Xcode project (xcodegen)");
  generateXcodeProject(appDir, game.identity.iosBundleId);

  const flutterPath = `/Users/ashutosh/flutter/bin:${process.env.PATH ?? ""}`;
  const buildArgs = [
    "build",
    "ios",
    "--profile",
    "--dart-define",
    "GAME_ENVIRONMENT=debug",
    "--dart-define",
    `APP_VERSION=${version}`,
    ...gameDartDefines(game),
  ];
  ctx.out(`flutter build ios --profile (APP_VERSION=${version})`);
  const build = await ctx.exec("flutter", buildArgs, {
    cwd: appDir,
    env: { PATH: flutterPath, IOS_DEVELOPMENT_TEAM: process.env.IOS_DEVELOPMENT_TEAM },
    inherit: true,
  });
  if (build.code !== 0) throw new Error(`flutter build ios failed (exit ${build.code})`);

  const runnerApp = join(appDir, "build/ios/iphoneos/Runner.app");
  ctx.out(`installing ${runnerApp}`);
  const install = await ctx.exec("xcrun", [
    "devicectl",
    "device",
    "install",
    "app",
    "--device",
    device.udid,
    runnerApp,
  ]);
  if (install.code !== 0)
    throw new Error(`devicectl install failed: ${install.stderr.trim().slice(0, 300)}`);

  const launch = await ctx.exec("xcrun", [
    "devicectl",
    "device",
    "process",
    "launch",
    "--device",
    device.udid,
    DEBUG_APP_BUNDLE_ID,
  ]);
  if (launch.code !== 0)
    throw new Error(`devicectl launch failed: ${launch.stderr.trim().slice(0, 300)}`);
  ctx.out(`installed and launched ${DEBUG_APP_BUNDLE_ID}`);
}

// ---- phone turn / play ----

export interface PhoneTurnOptions {
  observer: LudoApi;
  matchId: string;
  /** Token to move when a move is needed; overrides the strategy. */
  token?: number;
  strategy: Strategy;
  /** Explicit phone seat; defaults to the only seat the observer does not control. */
  seat?: number;
  /** Max wait for each state change after pressing a control. */
  settleMs?: number;
  /** agent-device session name (`--session`); omitted = agent-device default / AGENT_DEVICE_SESSION. */
  session?: string;
}

export type PhoneTurnResult =
  | { kind: "not-phone-turn"; currentSeat: number; phoneSeat: number }
  | { kind: "acted"; summary: string; state: WireMatchState }
  | { kind: "over"; state: WireMatchState };

export function resolvePhoneSeat(
  state: WireMatchState,
  observerSubject: string,
  explicit?: number,
): number {
  if (explicit !== undefined) {
    if (!state.players.some((player) => player.seat === explicit)) {
      throw new UsageError(`--seat ${explicit} is not in this match`);
    }
    return explicit;
  }
  const others = state.players.filter((player) => player.subject !== observerSubject);
  if (others.length !== 1) {
    throw new UsageError(
      `Cannot infer the phone seat (${others.length} non-observer seats); pass --seat <n>`,
    );
  }
  return others[0].seat;
}

function signature(state: WireMatchState): string {
  return [
    state.status,
    state.phase,
    state.current_player_index,
    state.current_roll,
    state.consecutive_sixes,
    state.updated_at,
  ].join("|");
}

async function waitForChange(
  ctx: Ctx,
  observer: LudoApi,
  matchId: string,
  before: string,
  timeoutMs: number,
): Promise<WireMatchState> {
  const deadline = ctx.now() + timeoutMs;
  while (true) {
    const state = await observer.getMatch(matchId);
    if (signature(state) !== before) return state;
    if (ctx.now() >= deadline) {
      throw new Error(`Timed out after ${timeoutMs}ms waiting for the phone's action to land`);
    }
    await ctx.sleep(400);
  }
}

/** One phone action cycle: roll (if due) then move (if a move is legal), verified through the API. */
export async function phoneTurn(ctx: Ctx, options: PhoneTurnOptions): Promise<PhoneTurnResult> {
  const settleMs = options.settleMs ?? 6000;
  let state = await options.observer.getMatch(options.matchId);
  if (isMatchOver(state)) return { kind: "over", state };
  if (state.status !== "active") throw new Error(`Match is ${state.status}, not active`);
  const phoneSeat = resolvePhoneSeat(state, options.observer.subject, options.seat);
  const current = state.players[state.current_player_index];
  if (current.seat !== phoneSeat) {
    return { kind: "not-phone-turn", currentSeat: current.seat, phoneSeat };
  }
  const color = current.color;
  const parts: string[] = [];

  if (state.phase === "awaiting_roll") {
    await pressIdentifier(ctx, "ludo-roll-dice", options.session);
    state = await waitForChange(ctx, options.observer, options.matchId, signature(state), settleMs);
    const moveNext =
      state.phase === "awaiting_move" &&
      state.players[state.current_player_index].seat === phoneSeat;
    parts.push(
      moveNext
        ? `rolled ${state.current_roll}`
        : "rolled (no legal move or turn passed; see match state)",
    );
    if (!moveNext) return { kind: "acted", summary: parts.join(", "), state };
  }

  if (state.phase === "awaiting_move") {
    const engine = toEngineState(state);
    const legal = legalMovesForSeat(engine, phoneSeat);
    if (legal.length === 0)
      return { kind: "acted", summary: parts.join(", ") || "no legal move", state };
    let tokenId: number;
    if (options.token !== undefined) {
      if (!legal.includes(options.token)) {
        throw new UsageError(`--token ${options.token} is not legal (legal: ${legal.join(",")})`);
      }
      tokenId = options.token;
    } else {
      tokenId = chooseToken(options.strategy, engine, legal, ctx.rng);
    }
    await pressIdentifier(ctx, `ludo-token-${color}-${tokenId}`, options.session);
    state = await waitForChange(ctx, options.observer, options.matchId, signature(state), settleMs);
    parts.push(`moved token ${tokenId} (legal: ${legal.join(",")})`);
  }
  return { kind: "acted", summary: parts.join(", "), state };
}

function phoneOptions(ctx: Ctx, parsed: ParsedArgs): PhoneTurnOptions {
  const strategy = parseStrategy(flagString(parsed, "strategy") ?? "first");
  if (strategy === "idle") throw new UsageError("the idle strategy cannot drive the phone");
  const settleMs = flagInt(parsed, "settle-ms");
  if (settleMs !== undefined && settleMs <= 0) throw new UsageError("--settle-ms must be > 0");
  return {
    observer: apiFor(ctx, requireFlag(parsed, "observer")),
    matchId: requirePositional(parsed, 2, "matchId"),
    token: flagInt(parsed, "token"),
    strategy,
    seat: flagInt(parsed, "seat"),
    settleMs,
    session: flagString(parsed, "session"),
  };
}

export async function phoneTurnCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const result = await phoneTurn(ctx, phoneOptions(ctx, parsed));
  if (result.kind === "over") {
    ctx.out(`match is ${result.state.status}`);
    return;
  }
  if (result.kind === "not-phone-turn") {
    process.exitCode = 3;
    ctx.out(
      `not the phone's turn: current seat ${result.currentSeat}, phone is seat ${result.phoneSeat}`,
    );
    return;
  }
  ctx.out(`phone: ${result.summary}`);
}

export async function phonePlayCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const options = phoneOptions(ctx, parsed);
  const until = parseUntil(flagString(parsed, "until"));
  const deadline = ctx.now() + (flagInt(parsed, "max-seconds") ?? 1800) * 1000;
  let turns = 0;
  while (ctx.now() < deadline) {
    if (until.kind === "turns" && turns >= until.turns) {
      ctx.out(`stopped after ${turns} phone turns`);
      return;
    }
    const result = await phoneTurn(ctx, options);
    if (result.kind === "over") {
      ctx.out(
        `match ${result.state.status}; winner order (seats): ${result.state.winner_order.join(" > ") || "-"}`,
      );
      return;
    }
    if (result.kind === "not-phone-turn") {
      await ctx.sleep(1000);
      continue;
    }
    turns++;
    ctx.out(`phone turn ${turns}: ${result.summary}`);
  }
  process.exitCode = 1;
  ctx.out("timed out");
}
