import { RANK_NAMES, rankOf, suitOf } from "@web-games/solitaire-core";
import { memo } from "preact/compat";
import { emblemPath, SUIT_SYMBOL_ID } from "./glyphs";
import { PIP_SIZE, pipLayout } from "./pips";

export const CARD_W = 100;
export const CARD_H = 140;

interface FaceProps {
  readonly card: number;
  readonly largeIndex: boolean;
}

const rankLabel = (rank: number): string => RANK_NAMES[rank - 1] ?? "?";

const Glyph = ({ suit, x, y, size }: { suit: number; x: number; y: number; size: number }) => (
  <use href={`#${SUIT_SYMBOL_ID(suit)}`} x={x} y={y} width={size} height={size} />
);

/** Corner index: rank and suit on one line (readable when overlapped), or stacked when large. */
function Index({ suit, label, large }: { suit: number; label: string; large: boolean }) {
  if (large) {
    return (
      <g class={`sc-${suit}`}>
        <text class="card-rank" x="7" y="38" font-size="42">
          {label}
        </text>
        <Glyph suit={suit} x={7} y={43} size={26} />
      </g>
    );
  }
  const width = label.length * 19.5;
  return (
    <g class={`sc-${suit}`}>
      <text class="card-rank" x="6" y="31" font-size="33">
        {label}
      </text>
      <Glyph suit={suit} x={6 + width + 2} y={7} size={24} />
    </g>
  );
}

function Centre({ suit, rank }: { suit: number; rank: number }) {
  if (rank === 1) {
    return (
      <g class={`sc-${suit}`}>
        <circle cx="50" cy="72" r="26" class="card-ring" />
        <Glyph suit={suit} x={30} y={52} size={40} />
      </g>
    );
  }
  if (rank >= 11) {
    return (
      <g class={`sc-${suit}`}>
        <path class="card-cartouche" d="M26 54L36 44H64L74 54V90L64 100H36L26 90Z" />
        <use
          href={`#em-${rank === 13 ? "king" : rank === 12 ? "queen" : "jack"}`}
          x="39"
          y="48"
          width="22"
          height="22"
        />
        <use
          href={`#em-${rank === 13 ? "king" : rank === 12 ? "queen" : "jack"}`}
          x="39"
          y="48"
          width="22"
          height="22"
          transform="rotate(180 50 72)"
        />
        <Glyph suit={suit} x={27} y={66} size={11} />
        <Glyph suit={suit} x={62} y={66} size={11} />
      </g>
    );
  }
  return (
    <g class={`sc-${suit}`}>
      {pipLayout(rank).map((pip) => (
        <g
          key={`${pip.x}-${pip.y}`}
          transform={pip.flip ? `rotate(180 ${pip.x} ${pip.y})` : undefined}
        >
          <Glyph suit={suit} x={pip.x - PIP_SIZE / 2} y={pip.y - PIP_SIZE / 2} size={PIP_SIZE} />
        </g>
      ))}
    </g>
  );
}

export const CardFaceArt = memo(function CardFaceArt({ card, largeIndex }: FaceProps) {
  const suit = suitOf(card);
  const rank = rankOf(card);
  const label = rankLabel(rank);
  return (
    <svg
      class="card-svg"
      viewBox={`0 0 ${CARD_W} ${CARD_H}`}
      aria-hidden="true"
      focusable="false"
      data-rank={rank}
      data-suit={suit}
    >
      <rect class="card-bg" x="0.5" y="0.5" width="99" height="139" rx="7" />
      <Index suit={suit} label={label} large={largeIndex} />
      <g transform="rotate(180 50 70)">
        <Index suit={suit} label={label} large={largeIndex} />
      </g>
      <Centre suit={suit} rank={rank} />
    </svg>
  );
});

export { emblemPath };
