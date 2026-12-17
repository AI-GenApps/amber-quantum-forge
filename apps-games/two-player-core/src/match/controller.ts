import { BOT_LEVELS, type BotLevel } from "../bot/types";
import { type MatchMode, otherSeat, type PerSeat, type Seat } from "./seats";
import type { MatchConfig, MatchEvent, MatchState, RoundOutcome } from "./types";

export const TICKS_PER_SECOND = 60;

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  pointsToWin: 3,
  maxRounds: 5,
  countdownTicks: 3 * TICKS_PER_SECOND,
  roundEndTicks: 2 * TICKS_PER_SECOND,
};

/** Round count for "first to N points" with no draws: the most rounds that can be needed. */
export const roundsForPoints = (pointsToWin: number): number => 2 * pointsToWin - 1;

const positiveInt = (name: string, value: number): number => {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`match config: ${name} must be a positive whole number, got ${value}`);
  }
  return value;
};

/** Fills a partial config with the defaults and rejects values that cannot make a match. */
export const createMatchConfig = (partial: Partial<MatchConfig> = {}): MatchConfig => {
  const merged = { ...DEFAULT_MATCH_CONFIG, ...partial };
  const pointsToWin = positiveInt("pointsToWin", merged.pointsToWin);
  // Without an explicit cap, allow the most rounds a first-to-N match can need.
  const maxRounds = positiveInt("maxRounds", partial.maxRounds ?? roundsForPoints(pointsToWin));
  // A cap below the points needed is allowed: the leader then wins on points.
  return {
    pointsToWin,
    maxRounds,
    countdownTicks: positiveInt("countdownTicks", merged.countdownTicks),
    roundEndTicks: positiveInt("roundEndTicks", merged.roundEndTicks),
  };
};

/** A new match in the setup phase. */
export const createMatch = (
  config: Partial<MatchConfig>,
  mode: MatchMode,
  level: BotLevel | null = null,
): MatchState => {
  if (mode === "bot" && (level === null || !BOT_LEVELS.includes(level))) {
    throw new Error(`createMatch: a bot match needs a bot level 1 to 3, got ${String(level)}`);
  }
  const full = createMatchConfig(config);
  return {
    phase: "setup",
    mode,
    level: mode === "bot" ? level : null,
    config: full,
    round: 1,
    scores: { p1: 0, p2: 0 },
    startSeat: "p1",
    firstSeat: "p1",
    countdown: 0,
    roundEnd: 0,
    playTicks: 0,
    lastOutcome: null,
    final: false,
    winner: null,
    matches: 0,
    paused: false,
  };
};

const wrongPhase = (event: string, state: MatchState): Error =>
  new Error(`match: cannot ${event} in phase "${state.phase}"`);

/** Seat that moves first in `round` (1-based): the match's start seat, then alternating. */
export const firstSeatOf = (startSeat: Seat, round: number): Seat =>
  round % 2 === 1 ? startSeat : otherSeat(startSeat);

/** Points a round adds: the outcome's own points, else one for the winner. */
export const pointsOf = (outcome: RoundOutcome): PerSeat<number> => {
  if (outcome.points) {
    return { p1: outcome.points.p1 ?? 0, p2: outcome.points.p2 ?? 0 };
  }
  return {
    p1: outcome.winner === "p1" ? 1 : 0,
    p2: outcome.winner === "p2" ? 1 : 0,
  };
};

/** The match winner by points; equal points are a draw. */
export const leader = (scores: PerSeat<number>): Seat | "draw" => {
  if (scores.p1 === scores.p2) return "draw";
  return scores.p1 > scores.p2 ? "p1" : "p2";
};

/** Whole seconds shown on the countdown ("3", "2", "1"). */
export const countdownDigit = (state: MatchState): number =>
  Math.ceil(state.countdown / TICKS_PER_SECOND);

const enterCountdown = (state: MatchState, round: number): MatchState => ({
  ...state,
  phase: "countdown",
  round,
  firstSeat: firstSeatOf(state.startSeat, round),
  countdown: state.config.countdownTicks,
  roundEnd: 0,
  playTicks: 0,
});

const tick = (state: MatchState): MatchState => {
  if (state.paused) return state;
  switch (state.phase) {
    case "countdown": {
      const countdown = state.countdown - 1;
      return countdown > 0
        ? { ...state, countdown }
        : { ...state, countdown: 0, phase: "playing", playTicks: 0 };
    }
    case "playing":
      return { ...state, playTicks: state.playTicks + 1 };
    case "round-end": {
      const roundEnd = state.roundEnd - 1;
      if (roundEnd > 0) return { ...state, roundEnd };
      if (state.final) {
        return { ...state, roundEnd: 0, phase: "match-end", winner: leader(state.scores) };
      }
      return enterCountdown(state, state.round + 1);
    }
    default:
      return state;
  }
};

const roundOver = (state: MatchState, outcome: RoundOutcome): MatchState => {
  if (state.phase !== "playing") throw wrongPhase("finish a round", state);
  const gained = pointsOf(outcome);
  const scores = { p1: state.scores.p1 + gained.p1, p2: state.scores.p2 + gained.p2 };
  const reached = scores.p1 >= state.config.pointsToWin || scores.p2 >= state.config.pointsToWin;
  return {
    ...state,
    phase: "round-end",
    scores,
    lastOutcome: outcome,
    roundEnd: state.config.roundEndTicks,
    final: reached || state.round >= state.config.maxRounds,
  };
};

/**
 * The match state machine: setup, countdown, playing, round-end, match-end. Pure and total over
 * its legal events; an event that makes no sense in the current phase throws with the phase named.
 * `tick`, `pause`, `resume` and `quit` are accepted anywhere.
 */
export const reduceMatch = (state: MatchState, event: MatchEvent): MatchState => {
  switch (event.type) {
    case "start":
      if (state.phase !== "setup") throw wrongPhase("start", state);
      return enterCountdown(state, 1);
    case "tick":
      return tick(state);
    case "round-over":
      return roundOver(state, event.outcome);
    case "rematch":
      if (state.phase !== "match-end") throw wrongPhase("rematch", state);
      return enterCountdown(
        {
          ...state,
          scores: { p1: 0, p2: 0 },
          lastOutcome: null,
          final: false,
          winner: null,
          matches: state.matches + 1,
          startSeat: otherSeat(state.startSeat),
        },
        1,
      );
    case "quit":
      return { ...createMatch(state.config, state.mode, state.level), matches: state.matches };
    case "pause":
      return { ...state, paused: true };
    case "resume":
      return { ...state, paused: false };
  }
};
