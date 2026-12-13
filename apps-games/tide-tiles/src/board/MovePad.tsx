import type { Move } from "@web-games/tide-tiles-core";
import { t } from "../strings";

const BUTTONS: ReadonlyArray<{
  move: Move;
  label: "game.moveUp" | "game.moveRight" | "game.moveDown" | "game.moveLeft";
  arrow: string;
}> = [
  { move: 3, label: "game.moveLeft", arrow: "←" },
  { move: 0, label: "game.moveUp", arrow: "↑" },
  { move: 2, label: "game.moveDown", arrow: "↓" },
  { move: 1, label: "game.moveRight", arrow: "→" },
];

/** Four move buttons for keyboard and screen-reader users; hidden until one of them has focus. */
export function MovePad({
  onMove,
  disabled,
}: {
  readonly onMove: (move: Move) => void;
  readonly disabled: boolean;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a plain labelled group, a fieldset would add form styling
    <div class="tt-pad" role="group" aria-label={t("game.moveControls")}>
      {BUTTONS.map(({ move, label, arrow }) => (
        <button
          key={move}
          type="button"
          class="tt-pad-btn"
          aria-label={t(label)}
          disabled={disabled}
          onClick={() => onMove(move)}
        >
          <span aria-hidden="true">{arrow}</span>
        </button>
      ))}
    </div>
  );
}
