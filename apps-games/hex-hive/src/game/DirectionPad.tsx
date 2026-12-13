import type { Direction } from "@web-games/hex-hive-core";
import { DirectionArrow } from "../components/icons";
import { t } from "../strings";
import { directionLabel } from "./labels";

/** The six slides as buttons, laid out like the Q W E / A S D keys. */
const PAD: ReadonlyArray<readonly [Direction, string]> = [
  [4, "Q"],
  [5, "W"],
  [0, "E"],
  [3, "A"],
  [2, "S"],
  [1, "D"],
];

export function DirectionPad({ onMove }: { readonly onMove: (direction: Direction) => void }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of buttons, not a form
    <div class="hh-pad" role="group" aria-label={t("game.directions")}>
      {PAD.map(([direction, key]) => (
        <button
          key={direction}
          type="button"
          class="wg-btn wg-btn--secondary hh-dir"
          aria-label={`Slide ${directionLabel(direction)} (${key})`}
          onClick={() => onMove(direction)}
        >
          <DirectionArrow direction={direction} />
          <span class="hh-dir-key" aria-hidden="true">
            {key}
          </span>
        </button>
      ))}
    </div>
  );
}
