import { MAX_TIDE, swipesUntilRise, TIDE_PERIOD } from "@web-games/tide-tiles-core";
import { t } from "../strings";
import type { GameView } from "./types";

export function StatBox({
  label,
  value,
  id,
}: {
  readonly label: string;
  readonly value: number;
  readonly id: string;
}) {
  return (
    <div class="tt-stat" data-stat={id}>
      <span class="tt-stat-label">{label}</span>
      <span class="tt-stat-value">{value.toLocaleString("en-US")}</span>
    </div>
  );
}

export const tideText = (view: GameView): string => {
  const { state } = view;
  if (state.tide >= MAX_TIDE) return t("game.tideMax");
  const until = swipesUntilRise(state);
  return until === 1 ? t("game.tideInOne") : t("game.tideIn", { count: until });
};

export const depthText = (tide: number): string =>
  tide === 0
    ? t("game.tideDry")
    : tide === 1
      ? t("game.tideRowOne")
      : t("game.tideRows", { rows: tide });

/** The tide clock: a pip for each swipe until the next rise, plus how deep the water is now. */
export function TideMeter({ view }: { readonly view: GameView }) {
  const { state } = view;
  const maxed = state.tide >= MAX_TIDE;
  const filled = maxed ? TIDE_PERIOD : TIDE_PERIOD - swipesUntilRise(state);
  return (
    <div class="tt-tide" data-tide-meter>
      <div class="tt-tide-head">
        <span class="tt-tide-label">{t("game.tideMeter")}</span>
        <span class="tt-tide-depth" data-tide-depth>
          {depthText(state.tide)}
        </span>
      </div>
      <div
        class="tt-pips"
        role="progressbar"
        aria-label={t("game.tideMeter")}
        aria-valuemin={0}
        aria-valuemax={TIDE_PERIOD}
        aria-valuenow={filled}
        aria-valuetext={tideText(view)}
      >
        {Array.from({ length: TIDE_PERIOD }, (_, i) => (
          <span
            key={i}
            class={`tt-pip${i < filled ? " tt-pip--on" : ""}${maxed ? " tt-pip--max" : ""}`}
          />
        ))}
      </div>
      <p class="tt-tide-text" data-tide-text>
        {tideText(view)}
      </p>
    </div>
  );
}
