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
      {PLANKS.map((y, i) => (
        <rect
          key={`shade-${y}`}
          x={2}
          y={y - 80}
          width={WIDTH - 4}
          height={80}
          fill={i % 2 ? CASH.grain : CASH.feltDark}
          opacity={0.28}
        />
      ))}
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
      {PLANKS.flatMap((y) =>
        [14, WIDTH - 14].map((x) => (
          <circle key={`${x}-${y}`} cx={x} cy={y - 9} r={2.4} fill={CASH.rim} />
        )),
      )}
      {/* The bank's mat in the middle, with its coin seal. */}
      <g opacity={0.85}>
        <rect
          x={WIDTH / 2 - 110}
          y={HALF - 70}
          width={220}
          height={140}
          rx={22}
          fill={CASH.noteDark}
          stroke={CASH.gold}
          stroke-width={4}
        />
        <circle cx={WIDTH / 2} cy={HALF} r={38} fill="none" stroke={CASH.gold} stroke-width={4} />
        <text
          x={WIDTH / 2}
          y={HALF + 15}
          text-anchor="middle"
          font-size={44}
          font-weight={800}
          fill={CASH.goldLight}
        >
          $
        </text>
      </g>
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
  bank: number | null;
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
      {[MOUTH_LEFT - 14, MOUTH_LEFT + MOUTH_WIDTH + 14].map((x) => (
        <g key={x}>
          <circle cx={x} cy={top - 3} r={2.6} fill={PALETTE.mist} />
          <circle cx={x} cy={top + MOUTH_DEPTH - 2} r={2.6} fill={PALETTE.mist} />
        </g>
      ))}
      <g transform={`translate(${MOUTH_LEFT + MOUTH_WIDTH + 10} ${top + 26})`}>
        <circle r={8} fill="none" stroke={CASH.gold} stroke-width={2.4} />
        <path d="M-11 0H11M0 -11V11" stroke={CASH.gold} stroke-width={2.4} stroke-linecap="round" />
      </g>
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
      {bank !== null && (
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
      )}
    </g>
  );
}
