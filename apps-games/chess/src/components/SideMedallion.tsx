import { type Color, KING, WHITE } from "@web-games/chess-core";
import { ART } from "../art/artColors";
import { ROYALE_SHAPES } from "../board/pieces/royale";

export interface SideMedallionProps {
  readonly color: Color;
}

/** Code-drawn medallion for a human player: a gold ring around the king of their colour. */
export function SideMedallion({ color }: SideMedallionProps) {
  const white = color === WHITE;
  const fill = white ? ART.whiteFill : ART.blackFill;
  const stroke = white ? ART.ground : ART.blackStroke;
  const accent = white ? ART.gold : ART.goldLight;
  const king = ROYALE_SHAPES[KING];
  return (
    <svg
      class="ch-art-svg"
      viewBox="0 0 100 100"
      aria-hidden="true"
      data-art-shape="side-medallion"
      data-side={white ? "white" : "black"}
    >
      <circle cx="50" cy="50" r="48" fill={white ? ART.discLight : ART.disc} />
      <g transform="translate(10 8) scale(0.8)">
        {(king?.body ?? []).map((d) => (
          <path
            key={d}
            d={d}
            fill={fill}
            stroke={stroke}
            stroke-width={3.5}
            stroke-linejoin="round"
          />
        ))}
        {(king?.accent ?? []).map((d) => (
          <path key={d} d={d} fill={accent} stroke={stroke} stroke-width={1.2} />
        ))}
      </g>
    </svg>
  );
}
