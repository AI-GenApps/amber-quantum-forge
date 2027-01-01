import type { Seat } from "@web-games/two-player-core";
import type { CardView } from "@web-games/two-player-core/games/35-pair-flip";
import { fill } from "../../i18n";
import { PALETTE } from "../../theme";
import { SEAT_COLOUR } from "./colours";
import { text } from "./messages";
import { SymbolMark, symbolName } from "./symbols";

/** A card is 78 by 66 drawing units, the same proportion as the plan's card size. */
const CARD_W = 78;
const CARD_H = 66;

/** The back: a butter card with a rounded border and a small teal diamond. */
function Back() {
  return (
    <g>
      <rect
        x="1.5"
        y="1.5"
        width={CARD_W - 3}
        height={CARD_H - 3}
        rx="10"
        fill={PALETTE.butter}
        stroke="#C99A2E"
        stroke-width="3"
      />
      <rect
        x="8"
        y="8"
        width={CARD_W - 16}
        height={CARD_H - 16}
        rx="6"
        fill="none"
        stroke="#C99A2E"
        stroke-width="1.2"
        stroke-dasharray="3 3"
        opacity="0.7"
      />
      <path
        d={`M${CARD_W / 2} 18l11 15-11 15-11-15z`}
        fill={PALETTE.teal}
        stroke={PALETTE.ink}
        stroke-width="1.6"
        stroke-linejoin="round"
      />
      <path
        d={`M${CARD_W / 2} 25l5 8-5 8-5-8z`}
        fill="none"
        stroke={PALETTE.paper}
        stroke-width="1.4"
        stroke-linejoin="round"
      />
    </g>
  );
}

export interface CardArtProps {
  card: CardView;
  /** The first card of this turn, shown with a butter ring. */
  selected: boolean;
}

/** One card, face down, face up or claimed, as an SVG in a 78 by 66 box. */
export function CardArt({ card, selected }: CardArtProps) {
  if (card.state === "down") {
    return (
      <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} class="pf__art" aria-hidden="true">
        <Back />
      </svg>
    );
  }
  const owner: Seat | null = card.state === "claimed" ? card.owner : null;
  const ring = owner ? SEAT_COLOUR[owner] : selected ? PALETTE.butter : "#B9B4CF";
  return (
    <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} class="pf__art" aria-hidden="true">
      <rect
        x="1.5"
        y="1.5"
        width={CARD_W - 3}
        height={CARD_H - 3}
        rx="10"
        fill={owner ? "#DAD6EA" : PALETTE.paper}
        stroke={ring}
        stroke-width={owner || selected ? 4 : 2}
      />
      <SymbolMark index={card.symbol} x={(CARD_W - 40) / 2} y={(CARD_H - 40) / 2} size={40} />
    </svg>
  );
}

export const cardLabel = (card: CardView, position: number): string => {
  const n = position + 1;
  if (card.state === "down") return fill(text.down, { n });
  const name = text.symbols[symbolName(card.symbol)];
  return fill(card.state === "claimed" ? text.taken : text.up, { n, name });
};
