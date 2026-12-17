import { HEIGHT, WIDTH } from "@web-games/two-player-core/games/20-quick-shot";
import { PALETTE } from "../../theme";
import { hexPoints } from "./geometry";

export const SHOT = {
  seat: { p1: PALETTE.coral, p2: "#4F9DFF" },
  skyTop: "#2A1B45",
  skyLow: "#5A2F5E",
  hillFar: "#3E2656",
  hillNear: "#2F1D47",
  cord: "#C9B8E0",
  bigRim: "#2EC4B6",
  bigFace: "#F6E9C8",
  smallRim: "#FFD166",
  smallFace: "#FF6B57",
  stripe: "#14162B",
  bulb: "#FFE9A8",
} as const;

/** The dusk fairground backdrop: plum sky, two soft hills and a string of lights. */
export function RangeBackdrop() {
  return (
    <g data-testid="range-backdrop">
      <defs>
        <linearGradient id="shot-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={SHOT.skyTop} />
          <stop offset="1" stop-color={SHOT.skyLow} />
        </linearGradient>
      </defs>
      <rect width={WIDTH} height={HEIGHT} rx={14} fill="url(#shot-sky)" />
      <path
        d={`M0 ${HEIGHT * 0.78}C70 ${HEIGHT * 0.62} 140 ${HEIGHT * 0.86} 220 ${HEIGHT * 0.74}S330 ${HEIGHT * 0.66} ${WIDTH} ${HEIGHT * 0.78}V${HEIGHT}H0Z`}
        fill={SHOT.hillFar}
      />
      <path
        d={`M0 ${HEIGHT * 0.9}C90 ${HEIGHT * 0.8} 170 ${HEIGHT * 0.96} 250 ${HEIGHT * 0.88}S330 ${HEIGHT * 0.84} ${WIDTH} ${HEIGHT * 0.9}V${HEIGHT}H0Z`}
        fill={SHOT.hillNear}
      />
      <path
        d={`M6 8Q${WIDTH / 2} 34 ${WIDTH - 6} 8`}
        fill="none"
        stroke={SHOT.cord}
        stroke-width={1.2}
        opacity={0.6}
      />
      {Array.from({ length: 9 }, (_, i) => {
        const t = (i + 0.5) / 9;
        return (
          <circle
            key={t}
            cx={6 + t * (WIDTH - 12)}
            cy={8 + 26 * Math.sin(Math.PI * t) * 0.5 + 1}
            r={3}
            fill={SHOT.bulb}
          />
        );
      })}
    </g>
  );
}

export interface TileProps {
  small: boolean;
  /** The cord runs from the string of lights down to the tile's top. */
  cordLength: number;
}

/** A hexagon tile hanging on a thin cord: striped centre, big in teal and cream, small in butter and coral. */
export function Tile({ small, cordLength }: TileProps) {
  const r = small ? 17 : 30;
  const rim = small ? SHOT.smallRim : SHOT.bigRim;
  const face = small ? SHOT.smallFace : SHOT.bigFace;
  return (
    <g>
      <line
        x1={0}
        x2={0}
        y1={-r - cordLength}
        y2={-r * 0.87}
        stroke={SHOT.cord}
        stroke-width={1}
        opacity={0.8}
      />
      <polygon points={hexPoints(r)} fill={rim} stroke={PALETTE.ink} stroke-width={1.4} />
      <polygon points={hexPoints(r * 0.7)} fill={face} />
      <rect
        x={-r * 0.62}
        y={-r * 0.14}
        width={r * 1.24}
        height={r * 0.28}
        fill={SHOT.stripe}
        opacity={0.85}
      />
      <circle r={r * 0.2} fill={rim} />
    </g>
  );
}

export interface CrosshairProps {
  colour: string;
  x: number;
  /** y of the height line, or null while the sideways line is still sweeping. */
  y: number | null;
  /** Dimmed during the recovery after a miss. */
  dim: boolean;
}

/** Two thin lines in the seat colour: the sideways line, then the height line with a small ring. */
export function Crosshair({ colour, x, y, dim }: CrosshairProps) {
  return (
    <g opacity={dim ? 0.3 : 1} data-testid="crosshair">
      <line x1={x} x2={x} y1={0} y2={HEIGHT} stroke={colour} stroke-width={y === null ? 2 : 3} />
      {y === null ? null : (
        <>
          <line x1={0} x2={WIDTH} y1={y} y2={y} stroke={colour} stroke-width={2} />
          <circle cx={x} cy={y} r={9} fill="none" stroke={PALETTE.paper} stroke-width={2} />
        </>
      )}
    </g>
  );
}

/** A puff where a shot landed: butter and coral for a hit, a small grey one for a miss. */
export function Puff({ x, y, age, hit }: { x: number; y: number; age: number; hit: boolean }) {
  const t = Math.min(1, age / 20);
  return (
    <g data-testid="shot-puff" data-hit={hit ? "true" : "false"} opacity={1 - t}>
      <circle
        cx={x}
        cy={y}
        r={(hit ? 10 : 5) + t * (hit ? 24 : 10)}
        fill={hit ? SHOT.smallRim : PALETTE.mist}
        opacity={0.7}
      />
      {hit
        ? Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            const d = 8 + t * 34;
            return (
              <circle
                key={a}
                cx={x + Math.cos(a) * d}
                cy={y + Math.sin(a) * d}
                r={3.2 * (1 - t) + 1}
                fill={i % 2 === 0 ? SHOT.smallFace : SHOT.bulb}
              />
            );
          })
        : null}
    </g>
  );
}
