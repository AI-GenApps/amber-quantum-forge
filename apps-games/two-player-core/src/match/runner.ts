import type { Rng } from "@web-games/kit";
import { BOT_LEVELS, type BotLevel } from "../bot/types";
import { createMatch, reduceMatch } from "./controller";
import { BOT_SEAT, type MatchMode, type Seat } from "./seats";
import type {
  GameCore,
  GameOptions,
  MatchConfig,
  MatchState,
  RoundOutcome,
  StepContext,
} from "./types";
import { validate } from "./validate";

/** Seed for one round: a stable mix of the match seed, the round and the rematch number. */
export const roundSeed = (seed: number, round: number, matches = 0): number => {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const part of [round, matches, 0x85ebca6b]) {
    h = Math.imul(h ^ part, 0x01000193) >>> 0;
    h ^= h >>> 15;
  }
  return h >>> 0;
};

/** Default fixed steps a turn-based bot waits before it moves. */
export const DEFAULT_BOT_THINK_TICKS: Readonly<Record<BotLevel, number>> = { 1: 60, 2: 42, 3: 24 };

export type RunnerEvent =
  | { readonly type: "countdown"; readonly digit: number }
  | { readonly type: "go" }
  | { readonly type: "action"; readonly seat: Seat; readonly bot: boolean }
  | { readonly type: "round-end"; readonly outcome: RoundOutcome }
  | { readonly type: "match-end"; readonly winner: Seat | "draw" }
  | { readonly type: "handoff"; readonly to: Seat };

/** One accepted input, for replays and determinism tests. */
export interface LogEntry<A> {
  readonly tick: number;
  readonly seat: Seat;
  readonly action: A;
  readonly bot: boolean;
}

export interface RunnerState<S> {
  readonly match: MatchState;
  /** The state of the current round's game; null before the first round starts. */
  readonly game: S | null;
  /** Seat the device must be handed to before play continues (pass-the-device games), else null. */
  readonly holdFor: Seat | null;
  /** Fixed steps run since the runner was created, across rounds. */
  readonly tick: number;
}

export interface Checkpoint<S> extends RunnerState<S> {
  id: string;
  rng: ReturnType<Rng["state"]>;
  botRng: ReturnType<Rng["state"]>;
  botReadyAt: number;
  lastDigit: number;
}
export interface MatchRunnerOptions<S, A, V> {
  readonly core: GameCore<S, A, V>;
  readonly seed: number;
  readonly mode: MatchMode;
  /** Required in a bot match, ignored in a friend match. */
  readonly level?: BotLevel;
  readonly config?: Partial<MatchConfig>;
  readonly gameOptions?: GameOptions;
  /** Makes a seeded generator, normally `createRng` from `@web-games/kit`. */
  readonly makeRng: (seed: number) => Rng;
}

export interface MatchRunner<S, A, V> {
  readonly core: GameCore<S, A, V>;
  state(): RunnerState<S>;
  checkpoint(): Checkpoint<S>;
  restore(value: Checkpoint<S>, restoreRng: (state: Checkpoint<S>["rng"]) => Rng): void;
  /** The seat's own view of the round, or null before a round exists. */
  view(seat: Seat): V | null;
  /** True for the seat the bot plays (seat 2 in a bot match). */
  isBot(seat: Seat): boolean;
  /** setup to countdown. */
  begin(): void;
  /** A player's action. Returns false when it is not accepted (wrong phase, seat, turn or rules). */
  submit(seat: Seat, action: A): boolean;
  /** One fixed step: countdown, bot, game step and round bookkeeping. */
  tick(): void;
  /** The device has been passed; play continues. */
  release(): void;
  rematch(): void;
  quit(): void;
  pause(): void;
  resume(): void;
  subscribe(listener: (event: RunnerEvent) => void): () => void;
  log(): readonly LogEntry<A>[];
}

/**
 * Drives one match of one game: the match state machine plus the game core, the bot and the
 * round rng. Pure and deterministic: the same seed and the same accepted inputs at the same steps
 * give the same match. Bots act through `submit`, the path a player uses.
 */
export const createMatchRunner = <S, A, V>(
  options: MatchRunnerOptions<S, A, V>,
): MatchRunner<S, A, V> => {
  const { core, makeRng, seed, mode } = options;
  const level: BotLevel | null = mode === "bot" ? (options.level ?? null) : null;
  if (mode === "bot") {
    if (level === null || !BOT_LEVELS.includes(level)) {
      throw new Error(`createMatchRunner(${core.id}): a bot match needs a level 1 to 3`);
    }
    if (!core.bot) throw new Error(`createMatchRunner(${core.id}): this game has no bot`);
  }
  if (core.kind === "realtime" && !core.step) {
    throw new Error(`createMatchRunner(${core.id}): a realtime game needs a step function`);
  }

  let match = createMatch({ ...core.match, ...options.config }, mode, level);
  let game: S | null = null;
  let holdFor: Seat | null = null;
  let tick = 0;
  let rng: Rng = makeRng(0);
  let botRng: Rng = makeRng(0);
  let botReadyAt = 0;
  let lastDigit = 0;
  const listeners = new Set<(event: RunnerEvent) => void>();
  const entries: LogEntry<A>[] = [];

  const emit = (event: RunnerEvent): void => {
    for (const listener of [...listeners]) listener(event);
  };
  const context = (): StepContext => ({ rng });
  const isBot = (seat: Seat): boolean => mode === "bot" && seat === BOT_SEAT;

  const startRound = (): void => {
    const rs = roundSeed(seed, match.round, match.matches);
    rng = makeRng(rs);
    botRng = makeRng(roundSeed(rs, 0xb07));
    core.bot?.reset?.();
    holdFor = null;
    botReadyAt = 0;
    lastDigit = 0;
    game = core.init({
      seed: rs,
      options: options.gameOptions ?? {},
      rng,
      firstSeat: match.firstSeat,
      mode,
      level,
      round: match.round,
    });
  };

  const dispatch = (event: Parameters<typeof reduceMatch>[1]): void => {
    const before = match;
    match = reduceMatch(match, event);
    if (
      match.phase === "countdown" &&
      (before.phase !== "countdown" || before.round !== match.round)
    ) {
      startRound();
    }
    if (match.phase === "countdown") {
      const digit = Math.ceil(match.countdown / 60);
      if (digit !== lastDigit) {
        lastDigit = digit;
        emit({ type: "countdown", digit });
      }
    }
    if (before.phase === "countdown" && match.phase === "playing") emit({ type: "go" });
    if (before.phase === "playing" && match.phase === "round-end" && match.lastOutcome) {
      emit({ type: "round-end", outcome: match.lastOutcome });
    }
    if (before.phase !== "match-end" && match.phase === "match-end" && match.winner) {
      emit({ type: "match-end", winner: match.winner });
    }
  };

  const checkOutcome = (): void => {
    if (game === null) return;
    const outcome = core.outcome(game);
    if (outcome) dispatch({ type: "round-over", outcome });
  };

  const accept = (seat: Seat, action: A, byBot: boolean): boolean => {
    if (match.phase !== "playing" || match.paused || game === null || holdFor !== null)
      return false;
    if (!byBot && isBot(seat)) return false;
    if (core.outcome(game)) return false;
    const actor = core.actor(game);
    if (actor === null || (actor !== "both" && actor !== seat)) return false;
    if (!core.isLegal(game, seat, action)) return false;
    const next = core.apply(game, seat, action, context());
    entries.push({ tick, seat, action, bot: byBot });
    const handoff =
      core.passDevice === true && mode === "friend" && core.kind === "turn"
        ? core.actor(next)
        : null;
    game = next;
    emit({ type: "action", seat, bot: byBot });
    if (handoff && handoff !== "both" && handoff !== seat && !core.outcome(next)) {
      holdFor = handoff;
      emit({ type: "handoff", to: handoff });
    }
    botReadyAt = tick + (core.botThinkTicks ?? DEFAULT_BOT_THINK_TICKS)[level ?? 2];
    checkOutcome();
    return true;
  };

  const botTurn = (): void => {
    if (!isBot(BOT_SEAT) || !core.bot || level === null || game === null || holdFor !== null)
      return;
    const actor = core.actor(game);
    if (actor === null || (actor !== "both" && actor !== BOT_SEAT)) return;
    if (core.kind === "turn" && tick < botReadyAt) return;
    const action = core.bot.pick(core.view(game, BOT_SEAT), botRng, level);
    if (action === null || action === undefined) return;
    if (!accept(BOT_SEAT, action, true)) {
      throw new Error(`${core.id}: the bot chose an action the rules refuse`);
    }
  };

  const runner: MatchRunner<S, A, V> = {
    core,
    state: () => ({ match, game, holdFor, tick }),
    checkpoint: () => ({
      id: core.id,
      match,
      game,
      holdFor,
      tick,
      rng: rng.state(),
      botRng: botRng.state(),
      botReadyAt,
      lastDigit,
    }),
    restore(value, restoreRng) {
      validate(value, core.id, mode, level);
      core.view(value.game, "p1");
      core.view(value.game, "p2");
      const next = restoreRng(value.rng),
        bot = restoreRng(value.botRng);
      core.bot?.reset?.();
      rng = next;
      botRng = bot;
      game = value.game;
      match = { ...value.match, paused: value.match.phase !== "match-end" };
      holdFor = value.holdFor;
      tick = value.tick;
      botReadyAt = value.botReadyAt;
      lastDigit = value.lastDigit;
      entries.length = 0;
    },
    view: (seat) => (game === null ? null : core.view(game, seat)),
    isBot,
    begin() {
      dispatch({ type: "start" });
    },
    submit: (seat, action) => accept(seat, action, false),
    tick() {
      if (match.paused) return;
      tick += 1;
      const wasPlaying = match.phase === "playing";
      dispatch({ type: "tick" });
      if (!wasPlaying || match.phase !== "playing" || game === null) return;
      botTurn();
      if (match.phase !== "playing" || game === null) return;
      if (core.kind === "realtime" && core.step) {
        game = core.step(game, context());
        checkOutcome();
      }
    },
    release() {
      holdFor = null;
      botReadyAt = tick + 1;
    },
    rematch() {
      // A second tap on the Rematch button lands after the match already restarted: ignore it.
      if (match.phase !== "match-end") return;
      dispatch({ type: "rematch" });
    },
    quit() {
      dispatch({ type: "quit" });
      game = null;
      holdFor = null;
    },
    pause() {
      dispatch({ type: "pause" });
    },
    resume() {
      dispatch({ type: "resume" });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    log: () => entries.slice(),
  };
  return runner;
};
