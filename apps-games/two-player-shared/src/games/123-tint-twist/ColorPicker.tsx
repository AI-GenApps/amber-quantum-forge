import { Mark, TINTS } from "./Card";
import { text } from "./messages";

/** The four colours for an Any card, each with its shape and name. */
export function ColorPicker({ onPick }: { onPick(color: number): void }) {
  return (
    <fieldset class="tt-colors" aria-label={text.choose}>
      {TINTS.map((tint, color) => (
        <button
          key={tint.fill}
          type="button"
          class="duo-button tt-color"
          data-testid={`tt-color-${color}`}
          style={{ background: tint.fill, color: tint.ink }}
          onClick={() => onPick(color)}
        >
          <Mark color={color} />
          <span>{text.colors[color]}</span>
        </button>
      ))}
    </fieldset>
  );
}
