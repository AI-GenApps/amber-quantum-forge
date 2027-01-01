import type { Card } from "@web-games/two-player-core/games/1-card-chase";
import { fill } from "../../i18n";
import { PALETTE } from "../../theme";
import { text } from "./messages";

/** What a card says, in words, for the screen reader and the status line. */
export const cardName = (card: Card): string => {
  switch (card.kind) {
    case "step":
      return fill(text.forward, { n: card.steps });
    case "back":
      return text.back;
    case "swap":
      return text.swap;
    case "launch":
      return text.launch;
  }
};

/** A line explaining the shown card, in the seat's own words. */
export const cardHint = (card: Card): string => {
  switch (card.kind) {
    case "step":
      if (card.steps > 2) return fill(text.move, { n: card.steps });
      return fill(card.steps === 2 ? text.moveOrLaunchAgain : text.moveOrLaunch, { n: card.steps });
    case "back":
      return text.backHint;
    case "swap":
      return text.swapHint;
    case "launch":
      return text.launchHint;
  }
};

/** The face art for the mark in the middle of a special card, drawn in code. */
function Mark({ card }: { card: Card }) {
  switch (card.kind) {
    case "back":
      return (
        <path
          d="M64 70 L36 70 L36 56 L12 78 L36 100 L36 86 L64 86 Z"
          fill={PALETTE.coral}
          transform="translate(8 -10)"
        />
      );
    case "swap":
      return (
        <g fill="none" stroke={PALETTE.teal} stroke-width="7" stroke-linecap="round">
          <path d="M28 62 H72 M60 50 L72 62 L60 74" />
          <path d="M72 94 H28 M40 82 L28 94 L40 106" />
        </g>
      );
    case "launch":
      return (
        <g transform="translate(0 -4)">
          <path d="M50 38 C66 60 66 84 50 108 C34 84 34 60 50 38 Z" fill={PALETTE.teal} />
          <circle cx="50" cy="68" r="7" fill={PALETTE.paper} />
          <path d="M40 100 L50 120 L60 100 Z" fill={PALETTE.butter} />
        </g>
      );
    case "step":
      return null;
  }
}

export interface CardArtProps {
  card: Card | null;
  width: number;
  testId?: string;
}

/** A card, off-white with a big numeral; null draws the back (butter with a teal diamond). */
export function CardArt({ card, width, testId }: CardArtProps) {
  const height = (width * 140) / 100;
  return (
    <svg
      class="cc-card"
      viewBox="0 0 100 140"
      width={width}
      height={height}
      role="img"
      aria-label={card === null ? text.deck : fill(text.card, { name: cardName(card) })}
      data-testid={testId}
      data-card={card === null ? "back" : cardName(card)}
    >
      <rect
        x="3"
        y="3"
        width="94"
        height="134"
        rx="12"
        fill={card === null ? PALETTE.butter : PALETTE.paper}
        stroke={PALETTE.ink}
        stroke-width="3"
      />
      {card === null ? (
        <>
          <rect
            x="12"
            y="12"
            width="76"
            height="116"
            rx="8"
            fill="none"
            stroke={PALETTE.ink}
            stroke-width="2"
            opacity="0.5"
          />
          <path d="M50 34 L80 70 L50 106 L20 70 Z" fill={PALETTE.teal} />
          <path d="M50 52 L66 70 L50 88 L34 70 Z" fill={PALETTE.butter} />
        </>
      ) : card.kind === "step" ? (
        <text
          x="50"
          y="86"
          text-anchor="middle"
          font-size={card.steps >= 10 ? 52 : 64}
          font-weight="800"
          fill={PALETTE.ink}
          font-family="system-ui, sans-serif"
        >
          {card.steps}
        </text>
      ) : (
        <>
          <Mark card={card} />
          <text
            x="50"
            y="128"
            text-anchor="middle"
            font-size="16"
            font-weight="800"
            fill={PALETTE.ink}
            font-family="system-ui, sans-serif"
          >
            {cardName(card).toUpperCase()}
          </text>
        </>
      )}
    </svg>
  );
}
