import { plural } from "@web-games/kit";
import type { LevelRecord, State } from "@web-games/merge-trails-core";
import { goalText, limitText, progressText } from "../copy/text";
import type { Profile } from "../save/profile";
import { levelOf } from "./describe";

/** The best score for the mode being played, counting the game in progress. */
export const bestScoreFor = (state: State, profile: Profile): number => {
  const { progress } = profile;
  const stored =
    state.mode === "level"
      ? (progress.levels[state.level - 1] as LevelRecord).bestScore
      : state.mode === "daily"
        ? progress.daily.bestScore
        : progress.endless.bestScore;
  return Math.max(stored, state.score);
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div class="mt-stat">
      <span class="mt-stat__label">{label}</span>
      <span class="mt-stat__value" data-testid={`stat-${label.toLowerCase()}`}>
        {value}
      </span>
    </div>
  );
}

/** Score, best and moves, then the goal line with its progress and the star thresholds. */
export function Hud({ state, profile }: { state: State; profile: Profile }) {
  const def = levelOf(state);
  const moves = def ? `${state.moves} / ${def.moveLimit}` : String(state.moves);
  return (
    <section class="mt-hud" aria-label="Game status">
      <div class="mt-stats">
        <Stat label="Score" value={state.score} />
        <Stat label="Best" value={bestScoreFor(state, profile)} />
        <Stat label="Moves" value={moves} />
      </div>
      {def ? (
        <p class="mt-goal">
          <strong>{goalText(def.goal)}</strong> in {limitText(def.moveLimit)}.{" "}
          <span class="mt-goal__progress">{progressText(def.goal, state)}.</span>{" "}
          <span class="mt-goal__stars">
            3 stars within {def.stars[0]} {plural(def.stars[0], "move", "moves")}, 2 within{" "}
            {def.stars[1]}.
          </span>
        </p>
      ) : (
        <p class="mt-goal">
          {state.mode === "daily"
            ? "One board a day. No undo. Your score goes on the daily list."
            : "Merge as long as you can. Best tile so far: "}
          {state.mode === "daily" ? null : <strong>{state.best}</strong>}
        </p>
      )}
    </section>
  );
}
