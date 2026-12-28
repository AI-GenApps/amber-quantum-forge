import type { BotLevel } from "../bot/types";
import type { Checkpoint } from "./runner";
import type { MatchMode } from "./seats";
export function validate<S>(
  value: Checkpoint<S>,
  id: string,
  mode: MatchMode,
  level: BotLevel | null,
): asserts value is Checkpoint<S> & { game: NonNullable<S> } {
  if (
    value.id !== id ||
    value.match.mode !== mode ||
    value.match.level !== level ||
    !value.game ||
    !Number.isSafeInteger(value.tick) ||
    value.tick < 0 ||
    !["countdown", "playing", "round-end", "match-end"].includes(value.match.phase) ||
    !Number.isSafeInteger(value.match.scores.p1) ||
    !Number.isSafeInteger(value.match.scores.p2)
  )
    throw Error("Incompatible match");
}
