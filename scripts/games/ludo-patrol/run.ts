#!/usr/bin/env bun
/**
 * Runs the Ludo Patrol device tests (apps-native/games/ludo/patrol_test) on an
 * iOS simulator and records wall-clock timings per phase.
 *
 *   bun run ludo:patrol -- onboarding
 *   bun run ludo:patrol -- room-match [--max-turns 6]
 *
 * See docs-internal/gaming/ludo-patrol.md. Logs and transcripts are written to
 * .agents/resources/<date>/ludo-patrol/<run>/ (videos are gitignored).
 */
import { type ChildProcess, spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { generateXcodeProject } from "../xcodegen";
import {
  dicePlan,
  firstFailureLine,
  formatSeconds,
  type PhaseTiming,
  parseArgs,
  parseMatchId,
  parseRoomCode,
  parseStep,
  renderPhases,
  USAGE,
} from "./lib";

const REPO_ROOT = resolve(import.meta.dir, "../../..");
const APP_DIR = join(REPO_ROOT, "apps-native/games/ludo");
const IOS_BUNDLE_ID = "app.w3dev.ludo";
const SIM_DEVICE_TYPE = "com.apple.CoreSimulator.SimDeviceType.iPhone-17";
const SIM_RUNTIME = "com.apple.CoreSimulator.SimRuntime.iOS-26-3";

const PATH = [
  "/Users/ashutosh/flutter/bin",
  join(homedir(), ".pub-cache/bin"),
  process.env.PATH ?? "",
].join(":");
// CocoaPods crashes under an ASCII locale; patrol/flutter shell out to it.
const CHILD_ENV: Record<string, string | undefined> = {
  ...process.env,
  PATH,
  LANG: "en_US.UTF-8",
  LC_ALL: "en_US.UTF-8",
  PATROL_ANALYTICS_ENABLED: "false",
};

const startedAt = Date.now();
const phases: PhaseTiming[] = [];
let logStream: ReturnType<typeof createWriteStream> | undefined;
const children = new Set<ChildProcess>();

function stamp(): string {
  return `[+${((Date.now() - startedAt) / 1000).toFixed(1)}s]`;
}

function say(line: string): void {
  const text = `${stamp()} ${line}`;
  console.log(text);
  logStream?.write(`${text}\n`);
}

async function phase<T>(name: string, body: () => Promise<T>): Promise<T> {
  const t0 = Date.now();
  say(`phase start: ${name}`);
  try {
    return await body();
  } finally {
    const ms = Date.now() - t0;
    phases.push({ name, ms });
    say(`phase end: ${name} (${formatSeconds(ms)})`);
  }
}

interface RunResult {
  code: number;
  lines: string[];
}

interface RunOptions {
  cwd?: string;
  env?: Record<string, string | undefined>;
  /** Transcript file name inside the run directory. */
  file?: string;
  /** Called for every output line with the script-clock time in ms. */
  onLine?: (line: string, at: number) => void;
}

function spawnLogged(
  runDir: string,
  command: string,
  args: string[],
  options: RunOptions = {},
): { child: ChildProcess; done: Promise<RunResult> } {
  const child = spawn(command, args, {
    cwd: options.cwd ?? REPO_ROOT,
    env: { ...CHILD_ENV, ...options.env },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  children.add(child);
  const out = options.file ? createWriteStream(join(runDir, options.file)) : undefined;
  out?.write(`$ ${[command, ...args].join(" ")}\n`);
  const lines: string[] = [];
  const handle = (line: string): void => {
    const at = Date.now() - startedAt;
    lines.push(line);
    out?.write(`[+${(at / 1000).toFixed(1)}s] ${line}\n`);
    options.onLine?.(line, at);
  };
  for (const stream of [child.stdout, child.stderr]) {
    if (stream) createInterface({ input: stream }).on("line", handle);
  }
  const done = new Promise<RunResult>((resolveDone) => {
    child.on("close", (code) => {
      children.delete(child);
      out?.end();
      resolveDone({ code: code ?? 1, lines });
    });
    child.on("error", (error) => {
      lines.push(String(error));
      resolveDone({ code: 127, lines });
    });
  });
  return { child, done };
}

function killTree(child: ChildProcess): void {
  if (child.pid === undefined || child.exitCode !== null) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    child.kill("SIGTERM");
  }
}

async function runOnce(
  runDir: string,
  command: string,
  args: string[],
  options: RunOptions = {},
): Promise<RunResult> {
  return spawnLogged(runDir, command, args, options).done;
}

// ---- simulator ----

interface SimDevice {
  udid: string;
  name: string;
  state: string;
  isAvailable: boolean;
}

async function listSimulators(runDir: string): Promise<SimDevice[]> {
  const result = await runOnce(runDir, "xcrun", ["simctl", "list", "devices", "-j"]);
  const parsed = JSON.parse(result.lines.join("\n")) as { devices: Record<string, SimDevice[]> };
  return Object.values(parsed.devices).flat();
}

async function ensureSimulator(runDir: string, name: string): Promise<string> {
  let sim = (await listSimulators(runDir)).find((d) => d.name === name && d.isAvailable);
  if (!sim) {
    say(`creating simulator '${name}'`);
    const created = await runOnce(runDir, "xcrun", [
      "simctl",
      "create",
      name,
      SIM_DEVICE_TYPE,
      SIM_RUNTIME,
    ]);
    if (created.code !== 0) throw new Error(`simctl create failed: ${created.lines.join(" ")}`);
    sim = (await listSimulators(runDir)).find((d) => d.name === name && d.isAvailable);
  }
  if (!sim) throw new Error(`simulator '${name}' not found after create`);
  if (sim.state !== "Booted") {
    say(`booting ${sim.udid}`);
    await runOnce(runDir, "xcrun", ["simctl", "boot", sim.udid]);
  }
  const status = await runOnce(runDir, "xcrun", ["simctl", "bootstatus", sim.udid, "-b"]);
  if (status.code !== 0) throw new Error(`simctl bootstatus failed: ${status.lines.join(" ")}`);
  return sim.udid;
}

// ---- prepare (flutter pub get, xcodegen, pod install) ----

async function prepare(runDir: string, physical: boolean, team?: string): Promise<void> {
  const pbxproj = join(APP_DIR, "ios/Runner.xcodeproj/project.pbxproj");
  const pubGet = await runOnce(runDir, "flutter", ["pub", "get"], {
    cwd: APP_DIR,
    file: "prepare-pub-get.log",
  });
  if (pubGet.code !== 0) throw new Error("flutter pub get failed (see prepare-pub-get.log)");

  if (physical) {
    const resolvedTeam = team ?? process.env.IOS_DEVELOPMENT_TEAM;
    if (!resolvedTeam) throw new Error("a physical device needs --team or IOS_DEVELOPMENT_TEAM");
    process.env.IOS_DEVELOPMENT_TEAM = resolvedTeam;
  } else {
    // Simulator builds need no signing: keep CODE_SIGNING_ALLOWED=NO in project.yml.
    delete process.env.IOS_DEVELOPMENT_TEAM;
  }
  const spec = readFileSync(join(APP_DIR, "ios/project.yml"), "utf8");
  const signed = spec.includes("DEVELOPMENT_TEAM");
  if (!spec.includes("RunnerUITests") || signed !== physical) {
    say("regenerating the Xcode project (xcodegen)");
    generateXcodeProject(APP_DIR, IOS_BUNDLE_ID);
  }
  const integrated = readFileSync(pbxproj, "utf8").includes("Pods_Runner_RunnerUITests");
  if (!integrated || !existsSync(join(APP_DIR, "ios/Pods/Manifest.lock"))) {
    const pods = await runOnce(runDir, "pod", ["install"], {
      cwd: join(APP_DIR, "ios"),
      file: "prepare-pod-install.log",
    });
    if (pods.code !== 0) throw new Error("pod install failed (see prepare-pod-install.log)");
  }
}

// ---- patrol ----

interface PatrolRun {
  code: number;
  lines: string[];
  /** Script-clock ms when `patrol test` was spawned and when it exited. */
  startAt: number;
  endAt: number;
  /** Script-clock ms of the first/last PATROL_STEP line (in-app test start/end). */
  firstStepAt?: number;
  lastStepAt?: number;
  steps: { at: number; ms: number; label: string }[];
}

function startPatrol(
  runDir: string,
  device: string,
  target: string,
  defines: string[],
  recordDir?: string,
): { child: ChildProcess; done: Promise<PatrolRun> } {
  const args = [
    "test",
    "--device",
    device,
    "--target",
    target,
    "--verbose",
    "--show-flutter-logs",
    ...defines.flatMap((d) => ["--dart-define", d]),
    ...(recordDir ? ["--record-video", "--video-output-dir", recordDir] : []),
  ];
  const steps: PatrolRun["steps"] = [];
  const startAt = Date.now() - startedAt;
  const { child, done } = spawnLogged(runDir, "patrol", args, {
    cwd: APP_DIR,
    file: "patrol-transcript.log",
    onLine: (line, at) => {
      const step = parseStep(line);
      if (step) steps.push({ at, ...step });
    },
  });
  return {
    child,
    done: done.then((result) => ({
      ...result,
      steps,
      startAt,
      endAt: Date.now() - startedAt,
      firstStepAt: steps[0]?.at,
      lastStepAt: steps.at(-1)?.at,
    })),
  };
}

// ---- main ----

const PATROL_PHASE = "patrol test (build + install + run)";
const REHEARSAL_PHASE = "app seat played by CLI (rehearsal)";

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE);
    return 0;
  }
  const options = parseArgs(argv);
  const testPhaseName = options.rehearse ? REHEARSAL_PHASE : PATROL_PHASE;
  const date = new Date().toISOString().slice(0, 10);
  const stampName = new Date().toISOString().slice(11, 19).replaceAll(":", "");
  const runName = options.runName ?? `${options.command}-${stampName}`;
  const runDir = join(REPO_ROOT, ".agents/resources", date, "ludo-patrol", runName);
  mkdirSync(runDir, { recursive: true });
  logStream = createWriteStream(join(runDir, "run.log"));
  say(`ludo:patrol ${options.command} -> ${runDir}`);

  let device = options.device;
  let privateSim = false;
  let physical = false;
  let recordDir: string | undefined;
  if (!options.rehearse) {
    if (device) {
      const known = (await listSimulators(runDir)).some((d) => d.udid === device);
      physical = !known;
      say(`device ${device} (${physical ? "physical" : "simulator"})`);
    } else {
      device = await phase("simulator boot", async () => {
        privateSim = true;
        return ensureSimulator(runDir, options.simName);
      });
    }
    if (!options.skipPrepare)
      await phase("prepare (pub get, xcodegen, pods)", () =>
        prepare(runDir, physical, options.team),
      );
    recordDir = options.record && !physical ? join(runDir, "video") : undefined;
    if (recordDir) mkdirSync(recordDir, { recursive: true });
  }

  let result: PatrolRun;
  let roomSummary: Record<string, unknown> = {};
  try {
    if (options.command === "onboarding") {
      const patrol = startPatrol(
        runDir,
        device as string,
        "patrol_test/onboarding_to_lobby_test.dart",
        [],
        recordDir,
      );
      result = await phase(testPhaseName, () => patrol.done);
    } else {
      const admin = (args: string[], file: string, onLine?: RunOptions["onLine"]) =>
        spawnLogged(runDir, "bun", ["run", "ludo:admin", "--", ...args], { file, onLine });
      const suffix = Math.random().toString(16).slice(2, 6);
      const nameA = `patrol-a-${suffix}`;
      const nameB = `patrol-b-${suffix}`;
      await phase("cli players", async () => {
        for (const name of [nameA, nameB]) {
          const created = await admin(["player", "new", "--name", name], `cli-player-${name}.log`)
            .done;
          if (created.code !== 0) throw new Error(`player new ${name} failed`);
        }
      });
      say(
        `players ${nameA} (creator, plays seat 0) and ${nameB} (${
          options.rehearse ? "plays the app seat in --rehearse" : "spare, unused in 2-seat rooms"
        })`,
      );

      let roomCode: string | undefined;
      let matchId: string | undefined;
      let resolveCode: (code: string) => void = () => undefined;
      let resolveMatch: (id: string) => void = () => undefined;
      const codePromise = new Promise<string>((r) => {
        resolveCode = r;
      });
      const matchPromise = new Promise<string>((r) => {
        resolveMatch = r;
      });
      const cliCreate = admin(
        [
          "room",
          "create",
          "--as",
          nameA,
          "--seats",
          "2",
          "--mode",
          options.mode,
          "--wait",
          "--timeout",
          "3600",
        ],
        "cli-room-create.log",
        (line) => {
          roomCode ??= parseRoomCode(line);
          if (roomCode && line.includes(roomCode)) resolveCode(roomCode);
          const id = parseMatchId(line);
          if (id) {
            matchId = id;
            resolveMatch(id);
          }
        },
      );
      const code = await Promise.race([
        codePromise,
        cliCreate.done.then(() => {
          throw new Error("room create exited before printing a code (see cli-room-create.log)");
        }),
      ]);
      say(`room code ${code}`);

      const defines = [`LUDO_ROOM_CODE=${code}`];
      if (options.maxTurns) defines.push(`LUDO_MAX_TURNS=${options.maxTurns}`);
      const patrol = options.rehearse
        ? rehearsal()
        : startPatrol(
            runDir,
            device as string,
            "patrol_test/private_room_vs_cli_test.dart",
            defines,
            recordDir,
          );

      /** No device: nameB joins the room and plays like the app seat would. */
      function rehearsal(): { done: Promise<PatrolRun> } {
        const startAt = Date.now() - startedAt;
        const steps: PatrolRun["steps"] = [];
        const mark = (label: string) => {
          const at = Date.now() - startedAt;
          steps.push({ at, ms: at - startAt, label });
        };
        const done = (async (): Promise<PatrolRun> => {
          const joined = await admin(
            ["room", "join", code, "--as", nameB],
            "cli-rehearsal-join.log",
          ).done;
          if (joined.code !== 0) return finish(joined.code, joined.lines);
          mark("joined (rehearsal)");
          const id = await matchPromise;
          const played = await admin(
            ["play", id, "--as", nameB, "--strategy", "first", "--max-seconds", "1800"],
            "cli-rehearsal-play.log",
          ).done;
          mark("rehearsal play finished");
          return finish(played.code, played.lines);
        })();
        function finish(code: number, lines: string[]): PatrolRun {
          return {
            code,
            lines,
            steps,
            startAt,
            endAt: Date.now() - startedAt,
            firstStepAt: steps[0]?.at,
            lastStepAt: steps.at(-1)?.at,
          };
        }
        return { done };
      }

      // CLI side: once the phone has joined, queue dice and start playing seat 0.
      const cliSide = (async () => {
        const id = await Promise.race([matchPromise, patrol.done.then(() => undefined)]);
        if (!id) return;
        const t0 = Date.now() - startedAt;
        say(`phone joined, match ${id}`);
        const plan = dicePlan();
        const queue = async (values: number[], n: number) =>
          admin(["admin", "dice", id, values.join(",")], `cli-dice-${n}.log`).done;
        await queue(plan[0], 1);
        admin(
          ["play", id, "--as", nameA, "--strategy", "first", "--max-seconds", "1800"],
          "cli-play.log",
        );
        say(`cli play started (${formatSeconds(Date.now() - startedAt - t0)} after join)`);
        for (const [i, batch] of plan.slice(1).entries()) await queue(batch, i + 2);
        roomSummary = { roomCode: code, matchId: id };
      })();

      result = await phase(testPhaseName, () => patrol.done);
      await Promise.race([cliSide, new Promise((r) => setTimeout(r, 5000))]);
      roomSummary = { roomCode: code, matchId };
      if (matchId) {
        const shown = await phase(
          "cli match show",
          async () =>
            admin(["match", "show", matchId as string, "--admin"], "cli-match-show.log").done,
        );
        const status = shown.lines.find((l) => /status|phase|winner/i.test(l));
        if (status) roomSummary.matchStatusLine = status.trim();
      }
    }
  } finally {
    for (const child of children) killTree(child);
    if (privateSim && options.shutdown && device) {
      await runOnce(runDir, "xcrun", ["simctl", "shutdown", device]);
    }
  }

  const passed = result.code === 0;
  const totalMs = Date.now() - startedAt;
  const buildInstallLaunchMs =
    result.firstStepAt !== undefined ? result.firstStepAt - result.startAt : undefined;
  const testRunMs =
    result.firstStepAt !== undefined ? result.endAt - result.firstStepAt : undefined;
  const inAppMs = inAppDuration(result);
  const summary = {
    command: options.command,
    passed,
    exitCode: result.code,
    device,
    privateSimulator: privateSim,
    rehearsal: options.rehearse,
    maxTurns: options.maxTurns ?? null,
    mode: options.mode,
    timingsMs: {
      total: totalMs,
      patrolProcess: result.endAt - result.startAt,
      buildInstallLaunch: buildInstallLaunchMs ?? null,
      testRun: testRunMs ?? null,
      testRunInAppClock: inAppMs ?? null,
      phases,
    },
    steps: result.steps.map((s) => ({ ms: s.ms, label: s.label })),
    failure: passed ? null : (firstFailureLine(result.lines) ?? "see patrol-transcript.log"),
    ...roomSummary,
  };
  writeFileSync(join(runDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);

  say(`result: ${passed ? "PASS" : "FAIL"} (exit ${result.code})`);
  if (!passed) say(`reason: ${summary.failure}`);
  const rows: PhaseTiming[] = [...phases];
  if (buildInstallLaunchMs !== undefined && !options.rehearse)
    rows.push({ name: "  of which build+install+launch", ms: buildInstallLaunchMs });
  if (testRunMs !== undefined && !options.rehearse)
    rows.push({ name: "  of which test run", ms: testRunMs });
  rows.push({ name: "total", ms: totalMs });
  console.log(`\n${renderPhases(rows)}`);
  console.log(`  logs: ${runDir}`);
  logStream?.end();
  return passed ? 0 : 1;
}

/** In-app time between the first and last PATROL_STEP (the app's own clock). */
function inAppDuration(result: PatrolRun): number | undefined {
  const first = result.steps[0];
  const last = result.steps.at(-1);
  return first && last ? last.ms - first.ms : undefined;
}

if (import.meta.main) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`ludo:patrol: ${message}`);
      if (message.startsWith("unknown") || message.includes("needs a value")) console.error(USAGE);
      for (const child of children) killTree(child);
      process.exit(2);
    },
  );
}
