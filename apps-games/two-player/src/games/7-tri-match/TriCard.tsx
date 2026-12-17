import type { Seat } from "@web-games/two-player-core";
import type { CardId } from "@web-games/two-player-core/games/7-tri-match";
import { CardFaceArt, cardLabel } from "./shapes";

export interface TriCardProps {
  index: number;
  card: CardId;
  seat: Seat;
  /** Who has this card picked: the claimant's seat colour frames it on both copies. */
  pickedBy: Seat | null;
  disabled: boolean;
  dim: boolean;
  width: number;
  height: number;
  onPress(event?: PointerEvent): void;
}

/**
 * One card. A press registers on pointer down (a race cannot wait for the lift); a click with no
 * pointer behind it (keyboard or screen reader) picks too.
 */
export function TriCard({
  index,
  card,
  seat,
  pickedBy,
  disabled,
  dim,
  width,
  height,
  onPress,
}: TriCardProps) {
  return (
    <button
      type="button"
      class={`tm-card${pickedBy ? ` tm-card--picked tm-card--${pickedBy}` : ""}${dim ? " tm-card--dim" : ""}`}
      style={{ width: `${width}px`, height: `${height}px` }}
      data-testid={`tm-card-${seat}-${index}`}
      data-card={card}
      data-picked={pickedBy ?? "none"}
      disabled={disabled}
      aria-label={cardLabel(card)}
      aria-pressed={pickedBy !== null}
      onPointerDown={(event: PointerEvent) => {
        event.preventDefault();
        onPress(event);
      }}
      onClick={(event: MouseEvent) => {
        if (event.detail === 0) onPress();
      }}
    >
      <CardFaceArt card={card} scope={seat} />
    </button>
  );
}
