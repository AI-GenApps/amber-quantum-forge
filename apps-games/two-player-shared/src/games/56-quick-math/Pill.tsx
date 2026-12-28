export type PillState = "idle" | "right" | "wrong" | "fade";

export interface PillProps {
  index: number;
  value: number | null;
  seat: "p1" | "p2";
  state: PillState;
  disabled: boolean;
  onPress(): void;
}

/** A tick and a cross, drawn as SVG strokes. */
function Mark({ state }: { state: PillState }) {
  if (state === "right") {
    return (
      <svg class="qm-pill__mark" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 13L10 19L20 6" />
      </svg>
    );
  }
  if (state === "wrong") {
    return (
      <svg class="qm-pill__mark" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 5L19 19M19 5L5 19" />
      </svg>
    );
  }
  return null;
}

/**
 * One answer pill. A press registers on pointer down (a reaction game cannot wait for the lift);
 * a click with no pointer behind it (keyboard or screen reader) answers too.
 */
export function Pill({ index, value, seat, state, disabled, onPress }: PillProps) {
  return (
    <button
      type="button"
      class={`qm-pill qm-pill--${seat} qm-pill--${state}`}
      data-testid={`qm-pill-${seat}-${index}`}
      data-state={state}
      disabled={disabled}
      onPointerDown={(event: PointerEvent) => {
        event.preventDefault();
        onPress();
      }}
      onClick={(event: MouseEvent) => {
        if (event.detail === 0) onPress();
      }}
    >
      <span class="qm-pill__value">{value ?? "?"}</span>
      <Mark state={state} />
    </button>
  );
}
