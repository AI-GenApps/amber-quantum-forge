/** Pure helpers for `run.ts` (kept separate so they are unit-testable). */

export type PatrolCommand = "onboarding" | "room-match";

export interface PatrolOptions {
  command: PatrolCommand;
  /** Simulator UDID or physical device id. When absent a private simulator is used. */
  device?: string;
  simName: string;
  maxTurns?: number;
  mode: "classic" | "quick";
  runName?: string;
  record: boolean;
  shutdown: boolean;
  skipPrepare: boolean;
  /** room-match without a device: a second CLI player stands in for the app seat. */
  rehearse: boolean;
  /** Apple development team for physical devices only. */
  team?: string;
}

export const DEFAULT_SIM_NAME = "Ludo Patrol iPhone 17";

export const USAGE = `Usage: bun run ludo:patrol -- <onboarding|room-match> [options]

  onboarding   Patrol test A: fresh install -> onboarding -> lobby (online tiles enabled)
  room-match   Patrol test B: a CLI player creates a 2-seat room, the app joins it and
               plays the match while \`ludo:admin play\` plays the other seat

Options:
  --device <udid>        Run on this device/simulator instead of the private simulator
                         (a physical device needs --team or IOS_DEVELOPMENT_TEAM)
  --sim-name <name>      Private simulator name (default "${DEFAULT_SIM_NAME}")
  --max-turns <n>        room-match: stop after the app seat rolled n times (default: play to the end)
  --mode classic|quick   room-match ruleset (default classic)
  --run-name <name>      Log directory name under .agents/resources/<date>/ludo-patrol/
  --no-record            Skip the simulator screen recording
  --shutdown             Shut the private simulator down at the end
  --skip-prepare         Skip flutter pub get / xcodegen / pod install
  --rehearse             room-match only, no device: a second CLI player plays the app seat
                         (checks the CLI orchestration and gives a server-side time baseline)
  --team <id>            Apple development team id (physical devices)
`;

function takeValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("--")) throw new Error(`${flag} needs a value`);
  return value;
}

export function parseArgs(argv: string[]): PatrolOptions {
  const command = argv[0];
  if (command !== "onboarding" && command !== "room-match") {
    throw new Error(`unknown command '${command ?? ""}' (expected onboarding or room-match)`);
  }
  const options: PatrolOptions = {
    command,
    simName: DEFAULT_SIM_NAME,
    mode: "classic",
    record: true,
    shutdown: false,
    skipPrepare: false,
    rehearse: false,
  };
  for (let i = 1; i < argv.length; i++) {
    const flag = argv[i];
    switch (flag) {
      case "--device":
        options.device = takeValue(argv, i++, flag);
        break;
      case "--sim-name":
        options.simName = takeValue(argv, i++, flag);
        break;
      case "--max-turns": {
        const n = Number(takeValue(argv, i++, flag));
        if (!Number.isInteger(n) || n < 1)
          throw new Error("--max-turns must be a positive integer");
        options.maxTurns = n;
        break;
      }
      case "--mode": {
        const mode = takeValue(argv, i++, flag);
        if (mode !== "classic" && mode !== "quick")
          throw new Error("--mode must be classic or quick");
        options.mode = mode;
        break;
      }
      case "--run-name":
        options.runName = takeValue(argv, i++, flag);
        break;
      case "--team":
        options.team = takeValue(argv, i++, flag);
        break;
      case "--no-record":
        options.record = false;
        break;
      case "--shutdown":
        options.shutdown = true;
        break;
      case "--skip-prepare":
        options.skipPrepare = true;
        break;
      case "--rehearse":
        options.rehearse = true;
        break;
      default:
        throw new Error(`unknown option '${flag}'`);
    }
  }
  if (options.rehearse && options.command !== "room-match")
    throw new Error("--rehearse only applies to room-match");
  return options;
}

/** `room ABC123 created (classic, 2 seats, status=waiting)` -> `ABC123`. */
export function parseRoomCode(line: string): string | undefined {
  return /room ([A-Z0-9]{6}) created/.exec(line)?.[1];
}

/** `room filled: match <uuid>` -> the match id. */
export function parseMatchId(line: string): string | undefined {
  return /room filled: match ([0-9a-f-]{36})/.exec(line)?.[1];
}

/** `PATROL_STEP <ms> <label>` printed by patrol_test/support/ludo_patrol.dart. */
export function parseStep(line: string): { ms: number; label: string } | undefined {
  const match = /PATROL_STEP (\d+) (.*)$/.exec(line);
  return match ? { ms: Number(match[1]), label: match[2] } : undefined;
}

/**
 * Scripted dice: mostly 6s (a seat leaves the yard and runs fast) with a 5
 * every third roll, which also avoids the "three sixes in a row forfeits the
 * turn" rule. The queue is consumed FIFO by whichever seat rolls. The server
 * accepts at most 20 values per request and 100 per match.
 */
export function dicePlan(batches = 5, perBatch = 20): number[][] {
  let n = 0;
  return Array.from({ length: batches }, () =>
    Array.from({ length: perBatch }, () => (n++ % 3 === 2 ? 5 : 6)),
  );
}

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export interface PhaseTiming {
  name: string;
  ms: number;
}

export function renderPhases(phases: PhaseTiming[]): string {
  const width = Math.max(...phases.map((p) => p.name.length));
  return phases.map((p) => `  ${p.name.padEnd(width)}  ${formatSeconds(p.ms)}`).join("\n");
}

/** First line of a patrol/xcodebuild log that looks like the failure cause. */
export function firstFailureLine(lines: string[]): string | undefined {
  const pattern =
    /(TestFailure|Expected:|Exception|failed on|timed out|Timeout|stalled|hard limit|BUILD FAILED|error:|\bFailed\b)/;
  return lines.find((line) => pattern.test(line))?.trim();
}
