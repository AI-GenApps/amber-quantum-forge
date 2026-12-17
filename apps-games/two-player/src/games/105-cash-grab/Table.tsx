import {
  HALF,
  HEIGHT,
  MOUTH_DEPTH,
  MOUTH_LEFT,
  MOUTH_WIDTH,
  WIDTH,
} from "@web-games/two-player-core/games/105-cash-grab";
import { PALETTE } from "../../theme";
import { CASH } from "./colours";

/** Plank seams across the table, drawn once. */
const PLANKS = [80, 160, 240, 320, 400, 480, 560];

/** The wooden table: planks, a rim, the centre line and a faint band where loot lands. */
export function TableFloor({ own }: { own: string }) {
  return (
    <g data-testid="cash-table">
      <rect x={-400} y={-400} width={WIDTH + 800} height={HEIGHT + 800} fill={CASH.rim} />
      <rect x={0} y={0} width={WIDTH} height={HEIGHT} rx={14} fill={CASH.felt} />
      {PLANKS.map((y) => (
        <line
          key={y}
          x1={4}
          x2={WIDTH - 4}
          y1={y}
          y2={y}
          stroke={CASH.feltDark}
          stroke-width={1.4}
          opacity={0.7}
        />
      ))}
      {[70, 190, 290].map((x) => (
        <path
          key={x}
          d={`M${x} ${HALF - 120}q14 60 0 120t0 120`}
          fill="none"
          stroke={CASH.grain}
          stroke-width={1}
          opacity={0.35}
        />
      ))}
      <rect x={0} y={HALF} width={WIDTH} height={HALF} rx={14} fill={own} opacity={0.08} />
      <line
        x1={6}
        x2={WIDTH - 6}
        y1={HALF}
        y2={HALF}
        stroke={PALETTE.butter}
        stroke-width={1.6}
        stroke-dasharray="7 6"
        opacity={0.55}
      />
      <rect
        x={0}
        y={0}
        width={WIDTH}
        height={HEIGHT}
        rx={14}
        fill="none"
        stroke={CASH.rim}
        stroke-width={4}
      />
    </g>
  );
}

export interface SafeProps {
  colour: string;
  /** Banked value shown on the safe's face. */
  bank: number;
  /** Lights the slot for a moment after a bank. */
  flash: boolean;
}

/** The seat's own safe at the bottom edge: a steel box, a glowing slot (the mouth) and a dial. */
export function Safe({ colour, bank, flash }: SafeProps) {
  const top = HEIGHT - MOUTH_DEPTH;
  const mid = MOUTH_LEFT + MOUTH_WIDTH / 2;
  return (
    <g data-testid="cash-safe">
      <rect
        x={MOUTH_LEFT - 20}
        y={top - 10}
        width={MOUTH_WIDTH + 40}
        height={MOUTH_DEPTH + 16}
        rx={12}
        fill={CASH.steel}
        stroke={colour}
        stroke-width={3}
      />
      <rect
        x={MOUTH_LEFT}
        y={top}
        width={MOUTH_WIDTH}
        height={MOUTH_DEPTH}
        rx={8}
        fill={PALETTE.ink}
        stroke={flash ? PALETTE.butter : colour}
        stroke-width={flash ? 3 : 1.6}
        class={flash ? "cash__slot--flash" : undefined}
      />
      <path
        d={`M${MOUTH_LEFT + 10} ${top + 8}h${MOUTH_WIDTH - 20}`}
        stroke={colour}
        stroke-width={2}
        stroke-dasharray="4 4"
        opacity={0.8}
      />
      <g transform={`translate(${MOUTH_LEFT - 10} ${top + 26})`}>
        <circle r={7} fill={CASH.steelLight} stroke={PALETTE.mist} stroke-width={1} />
        <path d="M0 -5V0L4 3" stroke={PALETTE.paper} stroke-width={1.4} fill="none" />
      </g>
      <text
        x={mid}
        y={top + 42}
        text-anchor="middle"
        font-size={26}
        font-weight={800}
        fill={PALETTE.paper}
        data-testid="cash-bank-own"
      >
        {bank}
      </text>
    </g>
  );
}
