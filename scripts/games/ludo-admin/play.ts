import type { LudoApi, WireMatchState } from "./api";
import { legalMovesForSeat, toEngineState } from "./board";
import type { Ctx } from "./context";
import { LudoApiError } from "./http";
import { chooseToken, type Strategy } from "./strategy";

export type Until = { kind: "end" } | { kind: "turns"; turns: number };

export function parseUntil(value: string | undefined): Until {
  if (value === undefined || value === "end") return { kind: "end" };
  const match = /^turns:(\d+)$/.exec(value);
  if (!match || Number(match[1]) < 1)
    throw new Error(`--until must be 'end' or 'turns:<k>', got '${value}'`);
  return { kind: "turns", turns: Number(match[1]) };
}

export interface ControlledSeat {
  api: LudoApi;
  strategy: Strategy;
}

export interface DriveOptions {
  until: Until;
  /** Hard stop so a stuck match cannot loop forever. */
  maxSeconds: number;
  pollMs: number;
  /** Called for each action taken; `verbose` decides whether it is printed. */
  onAction?: (line: string, actionNumber: number) => void;
}

export interface DriveResult {
  state: WireMatchState;
  actions: number;
  rolls: number;
  reason: "finished" | "abandoned" | "turn-limit" | "timeout";
}

const RECOVERABLE = new Set(["ludo_wrong_turn", "ludo_wrong_phase", "ludo_illegal_move"]);

function isTurnLimitReached(until: Until, rolls: number): boolean {
  return until.kind === "turns" && rolls >= until.turns;
}

/** A command failed mid-game; carries the last state read so callers can report where it broke. */
export class DriveError extends Error {
  constructor(
    readonly cause: unknown,
    readonly state: WireMatchState,
    readonly actions: number,
    readonly lastCommand: string,
  ) {
    super(cause instanceof Error ? cause.message : "command failed");
  }
}

export function isMatchOver(state: WireMatchState): boolean {
  return state.status === "finished" || state.status === "abandoned";
}

/**
 * Plays every seat in `seats` (an `idle` seat never acts) until the match ends,
 * the turn limit is reached, or `maxSeconds` elapses. State is read through the
 * first seat; each action is sent as the seat whose turn it is.
 */
export async function drive(
  ctx: Ctx,
  matchId: string,
  seats: readonly ControlledSeat[],
  options: DriveOptions,
): Promise<DriveResult> {
  const startedAt = ctx.now();
  let state = await seats[0].api.getMatch(matchId);
  let actions = 0;
  let rolls = 0;
  let consecutiveErrors = 0;
  let lastCommand = "none";

  while (true) {
    if (isMatchOver(state)) {
      return {
        state,
        actions,
        rolls,
        reason: state.status === "finished" ? "finished" : "abandoned",
      };
    }
    if (ctx.now() - startedAt > options.maxSeconds * 1000) {
      return { state, actions, rolls, reason: "timeout" };
    }

    const current = state.players[state.current_player_index];
    const seat =
      state.status === "active" && current
        ? seats.find((candidate) => candidate.api.subject === current.subject)
        : undefined;

    if (!seat || seat.strategy === "idle") {
      await ctx.sleep(options.pollMs);
      state = await seats[0].api.getMatch(matchId);
      continue;
    }

    try {
      if (state.phase === "awaiting_roll") {
        if (isTurnLimitReached(options.until, rolls)) {
          return { state, actions, rolls, reason: "turn-limit" };
        }
        lastCommand = `roll_dice by seat ${current.seat}`;
        state = await seat.api.command(matchId, { type: "roll_dice" });
        rolls++;
        actions++;
        const moveNext = state.phase === "awaiting_move";
        options.onAction?.(
          `seat ${current.seat} (${current.color}) ${moveNext ? `rolled ${state.current_roll}` : "rolled (no legal move, turn passed)"}`,
          actions,
        );
        if (isTurnLimitReached(options.until, rolls) && !moveNext) {
          return { state, actions, rolls, reason: isMatchOver(state) ? "finished" : "turn-limit" };
        }
      } else if (state.phase === "awaiting_move") {
        const engine = toEngineState(state);
        const legal = legalMovesForSeat(engine, current.seat);
        if (legal.length === 0) {
          state = await seat.api.getMatch(matchId);
          continue;
        }
        const tokenId = chooseToken(seat.strategy, engine, legal, ctx.rng);
        const roll = state.current_roll;
        lastCommand = `move_token ${tokenId} (roll ${roll}) by seat ${current.seat}`;
        state = await seat.api.command(matchId, { type: "move_token", tokenId });
        actions++;
        options.onAction?.(
          `seat ${current.seat} (${current.color}) moved token ${tokenId} with ${roll} [legal: ${legal.join(",")}]`,
          actions,
        );
        if (isTurnLimitReached(options.until, rolls)) {
          return { state, actions, rolls, reason: isMatchOver(state) ? "finished" : "turn-limit" };
        }
      }
      consecutiveErrors = 0;
    } catch (cause) {
      if (cause instanceof LudoApiError && RECOVERABLE.has(cause.code) && consecutiveErrors < 5) {
        consecutiveErrors++;
        state = await seats[0].api.getMatch(matchId);
        continue;
      }
      throw new DriveError(cause, state, actions, lastCommand);
    }
  }
}
