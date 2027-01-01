import { type PipCard, pipLabel } from "@web-games/two-player-core/kits/card";
import { PALETTE } from "../../theme";
import { SUIT_COLOURS, SuitGlyph } from "./SuitGlyph";
import "./card.css";
import { cardText } from "../messages/card";

/** Drawing units of a card: 100 wide, 140 tall. */
export const CARD_WIDTH = 100;
export const CARD_HEIGHT = 140;

export interface CardFaceProps {
  card: PipCard;
  /** Width in pixels; the height follows. Omit to fill the parent. */
  width?: number;
  selected?: boolean;
  /** Dimmed and not tappable. */
  disabled?: boolean;
}

const frame = (selected: boolean) => ({
  width: CARD_WIDTH - 4,
  height: CARD_HEIGHT - 4,
  x: 2,
  y: 2,
  rx: 10,
  stroke: selected ? PALETTE.butter : "#B9B4CF",
  "stroke-width": selected ? 4 : 1.5,
});

/** A playing card face: rank and suit in two corners and one large suit mark. Drawn in code. */
export function CardFace({ card, width, selected = false, disabled = false }: CardFaceProps) {
  const colour = SUIT_COLOURS[card.suit];
  return (
    <svg
      class={`card-face card-face--${card.suit}${selected ? " card-face--selected" : ""}${disabled ? " card-face--disabled" : ""}`}
      viewBox={`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`}
      width={width}
      height={width === undefined ? undefined : (width * CARD_HEIGHT) / CARD_WIDTH}
      role="img"
      aria-label={pipLabel(card)}
      data-testid={`card-${card.suit}-${card.rank}`}
    >
      <rect {...frame(selected)} fill={PALETTE.paper} />
      <text x={12} y={26} class="card-rank" fill={colour}>
        {card.rank}
      </text>
      <SuitGlyph suit={card.suit} x={17} y={36} size={13} />
      <g transform={`rotate(180 ${CARD_WIDTH / 2} ${CARD_HEIGHT / 2})`}>
        <text x={12} y={26} class="card-rank" fill={colour}>
          {card.rank}
        </text>
        <SuitGlyph suit={card.suit} x={17} y={36} size={13} />
      </g>
      <SuitGlyph suit={card.suit} x={CARD_WIDTH / 2} y={CARD_HEIGHT / 2} size={44} />
    </svg>
  );
}

/** The back of a card: the pack's woven pattern in the seat colours. */
export function CardBack({ width, label = cardText.faceDown }: { width?: number; label?: string }) {
  return (
    <svg
      class="card-face card-face--back"
      viewBox={`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`}
      width={width}
      height={width === undefined ? undefined : (width * CARD_HEIGHT) / CARD_WIDTH}
      role="img"
      aria-label={label}
      data-testid="card-back"
    >
      <rect {...frame(false)} fill={PALETTE.inkRaised} stroke={PALETTE.mist} />
      <rect x={10} y={10} width={80} height={120} rx={6} fill="none" stroke={PALETTE.line} />
      {Array.from({ length: 6 }, (_, row) =>
        Array.from({ length: 4 }, (_, col) => (
          <path
            key={`${row}-${col}`}
            d={`M${20 + col * 20} ${20 + row * 20}l10 10l-10 10l-10 -10z`}
            fill={(row + col) % 2 === 0 ? PALETTE.coral : PALETTE.teal}
            opacity={0.85}
          />
        )),
      )}
    </svg>
  );
}
