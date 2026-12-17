import { type PipCard, pipKey } from "@web-games/two-player-core/kits/card";
import { CardBack, CardFace } from "./CardFace";
import "./card.css";

export interface CardHandProps {
  cards: readonly PipCard[];
  /** Indexes of the cards that are raised as selected. */
  selected?: readonly number[];
  /** Show backs instead of faces (the rival's hand). */
  faceDown?: boolean;
  /** Card width in pixels. Default 56. */
  cardWidth?: number;
  /** Makes each card a button; omit for a display-only row. */
  onTap?(index: number): void;
  /** Indexes that cannot be tapped. */
  disabled?: readonly number[];
}

/** A row of cards. Cards overlap when there are many; each tappable card is a real button. */
export function CardHand({
  cards,
  selected = [],
  faceDown = false,
  cardWidth = 56,
  onTap,
  disabled = [],
}: CardHandProps) {
  return (
    <ul class="card-hand" data-testid="card-hand" style={{ "--card-w": `${cardWidth}px` }}>
      {cards.map((card, index) => {
        const isSelected = selected.includes(index);
        const face = faceDown ? (
          <CardBack width={cardWidth} />
        ) : (
          <CardFace card={card} width={cardWidth} selected={isSelected} />
        );
        return (
          <li
            key={`${pipKey(card)}-${index}`}
            class={isSelected ? "card-hand__item card-hand__item--up" : "card-hand__item"}
          >
            {onTap ? (
              <button
                type="button"
                class="card-hand__button"
                data-testid={`hand-card-${index}`}
                disabled={disabled.includes(index)}
                aria-pressed={isSelected}
                onClick={() => onTap(index)}
              >
                {face}
              </button>
            ) : (
              face
            )}
          </li>
        );
      })}
    </ul>
  );
}
