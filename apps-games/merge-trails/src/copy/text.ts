import { plural } from "@web-games/kit";
import { type Goal, iceLeft, type LevelDef, type State } from "@web-games/merge-trails-core";
import { GAME_TITLE } from "../brand";

export const goalText = (goal: Goal): string => {
  if (goal.kind === "tier") return `Make a tier ${goal.tier} tile`;
  if (goal.kind === "score") return `Score ${goal.score} points`;
  return "Melt every ice cell";
};

export const limitText = (moveLimit: number): string =>
  `${moveLimit} ${plural(moveLimit, "move", "moves")}`;

/** "Best tile 3 of 5", "Ice left 2", "Score 40 of 150": how far along the goal is. */
export const progressText = (goal: Goal, state: State): string => {
  if (goal.kind === "tier") return `Best tile ${state.best} of ${goal.tier}`;
  if (goal.kind === "score") return `Score ${state.score} of ${goal.score}`;
  return `Ice left ${iceLeft(state.cells)}`;
};

export const starsText = (stars: number): string => `${stars} ${plural(stars, "star", "stars")}`;

export const modeTitle = (state: State, def: LevelDef | null): string => {
  if (state.mode === "level" && def) return `Level ${def.id} · ${def.name}`;
  if (state.mode === "daily") return "Daily Trail";
  return `Endless ${state.size}×${state.size}`;
};

export const lossText = (status: State["status"]): string =>
  status === "outOfMoves"
    ? "You ran out of moves."
    : "No swipe can move a tile. The trail is blocked.";

export const levelShare = (def: LevelDef, stars: number, moves: number): string =>
  `${GAME_TITLE}: I cleared level ${def.id}, ${def.name}, with ${starsText(stars)} in ${moves} ${plural(moves, "move", "moves")}.`;

export const dailyShare = (date: string, score: number, best: number, streak: number): string =>
  `${GAME_TITLE} Daily Trail ${date}: ${score} points, best tile ${best}, ${streak} day streak.`;

export const endlessShare = (size: number, score: number, best: number): string =>
  `${GAME_TITLE} Endless ${size}×${size}: ${score} points, best tile ${best}.`;

/** Time until the next UTC midnight, written "5h 12m". */
export const untilNextDaily = (nowMs: number): string => {
  const day = 86_400_000;
  const left = day - (nowMs % day);
  const hours = Math.floor(left / 3_600_000);
  const minutes = Math.floor((left % 3_600_000) / 60_000);
  return `${hours}h ${minutes}m`;
};
