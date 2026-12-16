import type { Rng } from "@web-games/kit";
import { BOT_LEVELS, type Bot, type BotLevel } from "../bot/types";
import { createMatchRunner, type MatchRunner, type RunnerState } from "../match/runner";
import type { PerSeat, Seat } from "../match/seats";
import type { GameCore, GameOptions, MatchConfig } from "../match/types";

/** Default cap on fixed steps for one match (60 steps = 1 second of play). */
export const DEFAULT_MAX_TICKS = 600_000;

export interface BotHarnessOptions<S, A, V> {
  readonly core: GameCore<S, A, V>;
  /** Makes a seeded generator, normally `createRng` from `@web-games/kit`. */
  readonly makeRng: (seed: number) => Rng;
  /** Matches to play; match `i` uses seed `seed + i`. Default 20. */
  readonly matches?: number;
  readonly seed?: number;
  /** Bot level per seat. Default level 2 for both. */
  readonly levels?: PerSeat<BotLevel>;
  /**
   * A separate bot for seat 1. Seat 2 always plays the core's own bot through the runner, as it
   * does in a real bot match. Stateful bots (a reaction timer) must not be shared between the
   * seats, so give seat 1 its own instance; the default is the core's bot.
   */
  readonly seatOneBot?: Bot<V, A | null>;
  readonly config?: Partial<MatchConfig>;
  readonly gameOptions?: GameOptions;
  /** A match still running after this many steps is reported as a timeout. */
  readonly maxTicks?: number;
}

export type BotMatchStatus = "finished" | "timeout" | "error";

export interface BotMatchRecord {
  readonly index: number;
  readonly seed: number;
  readonly status: BotMatchStatus;
  /** The match winner, "draw", or null when the match did not finish. */
  readonly winner: Seat | "draw" | null;
  readonly rounds: number;
  readonly ticks: number;
  readonly scores: PerSeat<number>;
  /** Actions the runner accepted from each seat. */
  readonly actions: PerSeat<number>;
  /** The message of the error that stopped the match, when `status` is "error". */
  readonly error?: string;
}

export interface BotHarnessReport {
  readonly game: string;
  readonly levels: PerSeat<BotLevel>;
  readonly matches: number;
  readonly finished: number;
  readonly timeouts: number;
  readonly errors: number;
  readonly wins: PerSeat<number>;
  readonly draws: number;
  /** Wins as a fraction of finished matches (0 when none finished). */
  readonly winRate: PerSeat<number>;
  readonly drawRate: number;
  readonly meanRounds: number;
  readonly meanTicks: number;
  readonly records: readonly BotMatchRecord[];
}

const DEFAULT_LEVELS: PerSeat<BotLevel> = { p1: 2, p2: 2 };

const checkLevel = (seat: Seat, level: BotLevel): void => {
  if (!BOT_LEVELS.includes(level)) {
    throw new Error(`runBotMatches: ${seat} needs a bot level 1 to 3, got ${String(level)}`);
  }
};

/** Counts accepted actions per seat by watching the runner's log. */
const countActions = <A>(runner: MatchRunner<unknown, A, unknown>): PerSeat<number> => {
  const counts = { p1: 0, p2: 0 };
  for (const entry of runner.log()) counts[entry.seat] += 1;
  return counts;
};

const playOne = <S, A, V>(
  options: BotHarnessOptions<S, A, V>,
  levels: PerSeat<BotLevel>,
  index: number,
): BotMatchRecord => {
  const { core } = options;
  const seed = (options.seed ?? 1) + index;
  const maxTicks = options.maxTicks ?? DEFAULT_MAX_TICKS;
  const seatOne = options.seatOneBot ?? core.bot;
  if (!seatOne) throw new Error(`runBotMatches: ${core.id} has no bot to play seat 1`);
  const runner = createMatchRunner<S, A, V>({
    core,
    seed,
    mode: "bot",
    level: levels.p2,
    ...(options.config ? { config: options.config } : {}),
    ...(options.gameOptions ? { gameOptions: options.gameOptions } : {}),
    makeRng: options.makeRng,
  });
  const botRng = options.makeRng(seed ^ 0x5eed);
  let lastRound = 0;
  let state: RunnerState<S> = runner.state();
  const record = (status: BotMatchStatus, error?: string): BotMatchRecord => ({
    index,
    seed,
    status,
    winner: state.match.winner,
    rounds: state.match.round,
    ticks: state.tick,
    scores: state.match.scores,
    actions: countActions(runner),
    ...(error === undefined ? {} : { error }),
  });

  try {
    runner.begin();
    while (runner.state().match.phase !== "match-end") {
      state = runner.state();
      if (state.tick >= maxTicks) return record("timeout");
      if (state.match.round !== lastRound) {
        lastRound = state.match.round;
        // A new round: stateful bots start fresh, as the runner does for the seat 2 bot.
        seatOne.reset?.();
      }
      seatOneTurn(runner, core, seatOne, botRng, levels.p1);
      runner.tick();
    }
    state = runner.state();
    return record("finished");
  } catch (error) {
    state = runner.state();
    return record("error", error instanceof Error ? error.message : String(error));
  }
};

/** Seat 1 acts through `submit`, the path a player's touch takes. */
const seatOneTurn = <S, A, V>(
  runner: MatchRunner<S, A, V>,
  core: GameCore<S, A, V>,
  bot: Bot<V, A | null>,
  rng: Rng,
  level: BotLevel,
): void => {
  const { match, game } = runner.state();
  if (match.phase !== "playing" || match.paused || game === null) return;
  const actor = core.actor(game);
  if (actor !== "p1" && actor !== "both") return;
  const view = runner.view("p1");
  if (view === null) return;
  const action = bot.pick(view, rng, level);
  if (action === null || action === undefined) return;
  if (!runner.submit("p1", action)) {
    throw new Error(`${core.id}: the seat 1 bot chose an action the rules refuse`);
  }
};

/**
 * Plays bots against each other through the real match runner: seat 1's bot submits like a player,
 * seat 2's bot runs inside the runner as in a bot match. Never throws for a game fault: a match that
 * raises an error or runs past `maxTicks` is recorded, so one report shows every problem.
 */
export const runBotMatches = <S, A, V>(options: BotHarnessOptions<S, A, V>): BotHarnessReport => {
  const levels = options.levels ?? DEFAULT_LEVELS;
  checkLevel("p1", levels.p1);
  checkLevel("p2", levels.p2);
  const total = options.matches ?? 20;
  if (!Number.isInteger(total) || total < 1) {
    throw new Error(`runBotMatches: matches must be a positive whole number, got ${total}`);
  }
  const records: BotMatchRecord[] = [];
  for (let index = 0; index < total; index += 1) records.push(playOne(options, levels, index));

  const finished = records.filter((r) => r.status === "finished");
  const wins = { p1: 0, p2: 0 };
  let draws = 0;
  for (const r of finished) {
    if (r.winner === "draw") draws += 1;
    else if (r.winner !== null) wins[r.winner] += 1;
  }
  const share = (n: number): number => (finished.length === 0 ? 0 : n / finished.length);
  const mean = (pick: (r: BotMatchRecord) => number): number =>
    finished.length === 0 ? 0 : finished.reduce((sum, r) => sum + pick(r), 0) / finished.length;
  return {
    game: options.core.id,
    levels,
    matches: total,
    finished: finished.length,
    timeouts: records.filter((r) => r.status === "timeout").length,
    errors: records.filter((r) => r.status === "error").length,
    wins,
    draws,
    winRate: { p1: share(wins.p1), p2: share(wins.p2) },
    drawRate: share(draws),
    meanRounds: mean((r) => r.rounds),
    meanTicks: mean((r) => r.ticks),
    records,
  };
};

export interface HarnessExpectations {
  /** Allow matches that hit `maxTicks`. Default false: every match must end. */
  readonly allowTimeouts?: boolean;
  /** Each seat must take at least this many actions in total across the run. Default 1. */
  readonly minActionsPerSeat?: number;
}

/** Throws one error that lists every problem in the report, or returns the report when clean. */
export const assertBotReport = (
  report: BotHarnessReport,
  expectations: HarnessExpectations = {},
): BotHarnessReport => {
  const problems: string[] = [];
  for (const r of report.records) {
    if (r.status === "error") problems.push(`match ${r.index} (seed ${r.seed}) threw: ${r.error}`);
    if (r.status === "timeout" && !expectations.allowTimeouts) {
      problems.push(`match ${r.index} (seed ${r.seed}) did not end within ${r.ticks} steps`);
    }
  }
  const minActions = expectations.minActionsPerSeat ?? 1;
  for (const seat of ["p1", "p2"] as const) {
    const taken = report.records.reduce((sum, r) => sum + r.actions[seat], 0);
    if (report.finished > 0 && taken < minActions) {
      problems.push(`${seat} took ${taken} actions in total, expected at least ${minActions}`);
    }
  }
  if (problems.length > 0) {
    throw new Error(
      `${report.game}: bot harness found ${problems.length} problem(s):\n${problems.join("\n")}`,
    );
  }
  return report;
};

export interface LevelMatrixCell {
  readonly p1: BotLevel;
  readonly p2: BotLevel;
  readonly report: BotHarnessReport;
}

/** Runs the same options for every pair of levels, to compare how strength changes the results. */
export const runLevelMatrix = <S, A, V>(
  options: Omit<BotHarnessOptions<S, A, V>, "levels">,
  pairs: readonly (readonly [BotLevel, BotLevel])[] = [
    [1, 1],
    [2, 2],
    [3, 3],
    [3, 1],
    [1, 3],
  ],
): readonly LevelMatrixCell[] =>
  pairs.map(([p1, p2]) => ({
    p1,
    p2,
    report: runBotMatches({ ...options, levels: { p1, p2 } }),
  }));

/** One line per report, for logs and the evidence folder. */
export const summariseReport = (report: BotHarnessReport): string =>
  `${report.game} L${report.levels.p1}v${report.levels.p2}: ${report.finished}/${report.matches} finished, ` +
  `p1 ${report.wins.p1} p2 ${report.wins.p2} draws ${report.draws}, ` +
  `timeouts ${report.timeouts}, errors ${report.errors}, ` +
  `mean ${report.meanRounds.toFixed(1)} rounds / ${Math.round(report.meanTicks)} steps`;
