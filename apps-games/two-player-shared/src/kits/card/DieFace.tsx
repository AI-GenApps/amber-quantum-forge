import { PALETTE } from "../../theme";
import "./card.css";
import { fill } from "../../i18n";
import { cardText } from "../messages/card";

/** Pip positions on a 3 by 3 layout (0 to 2 across, 0 to 2 down) for each face of a six-sided die. */
const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  5: [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  6: [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
};

export interface DieFaceProps {
  /** 1 to 6; 0 draws an unrolled die. */
  value: number;
  held?: boolean;
  /** Size in pixels. */
  size?: number;
}

/** A six-sided die drawn in code. Held dice get a butter frame. */
export function DieFace({ value, held = false, size }: DieFaceProps) {
  const pips = PIPS[value] ?? [];
  return (
    <svg
      class={`die-face${held ? " die-face--held" : ""}`}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={value === 0 ? cardText.notRolled : fill(cardText.showing, { value })}
      data-testid={`die-${value}`}
    >
      <rect
        x={5}
        y={5}
        width={90}
        height={90}
        rx={18}
        fill={PALETTE.paper}
        stroke={held ? PALETTE.butter : "#B9B4CF"}
        stroke-width={held ? 7 : 2}
      />
      {pips.map(([col, row]) => (
        <circle
          key={`${col}${row}`}
          cx={25 + col * 25}
          cy={25 + row * 25}
          r={8.5}
          fill={PALETTE.ink}
        />
      ))}
      {value === 0 ? (
        <text
          x={50}
          y={52}
          text-anchor="middle"
          dominant-baseline="central"
          font-size={58}
          font-weight={800}
          fill={PALETTE.ink}
        >
          ?
        </text>
      ) : null}
    </svg>
  );
}
