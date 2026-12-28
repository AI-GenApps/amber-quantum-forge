import { PALETTE } from "../../theme";
import { BEND_RADIUS, HALF_STRAIGHT, loopPath, ROAD_WIDTH } from "./geometry";

export const RACE = {
  seat: { p1: PALETTE.coral, p2: "#4F9DFF" },
  infield: "#1E5560",
  infieldDark: "#173F49",
  grass: "#0F2F38",
  road: "#6B6570",
  roadEdge: "#4E4955",
  stripe: "#E9E2D2",
  cream: "#F6E9C8",
  flameOuter: "#FF6B57",
  flameInner: "#FFD166",
} as const;

const KERB = 7;

/** The loop: dusk-teal infield, a warm grey road with a pale centre stripe, butter and coral kerbs. */
export function TrackBackdrop() {
  const outer = BEND_RADIUS + ROAD_WIDTH / 2;
  const inner = BEND_RADIUS - ROAD_WIDTH / 2;
  return (
    <g data-testid="track-loop">
      <path d={loopPath(outer + KERB + 6)} fill={RACE.grass} />
      <path d={loopPath(inner - KERB)} fill={RACE.infield} />
      <path
        d={loopPath(BEND_RADIUS)}
        fill="none"
        stroke={RACE.roadEdge}
        stroke-width={ROAD_WIDTH + 6}
      />
      <path d={loopPath(BEND_RADIUS)} fill="none" stroke={RACE.road} stroke-width={ROAD_WIDTH} />
      {[outer + KERB / 2, inner - KERB / 2].map((r) => (
        <g key={r}>
          <path
            d={loopPath(r)}
            fill="none"
            stroke={RACE.flameInner}
            stroke-width={KERB}
            stroke-dasharray="16 16"
          />
          <path
            d={loopPath(r)}
            fill="none"
            stroke={RACE.flameOuter}
            stroke-width={KERB}
            stroke-dasharray="16 16"
            stroke-dashoffset={16}
          />
        </g>
      ))}
      <path
        d={loopPath(BEND_RADIUS)}
        fill="none"
        stroke={RACE.stripe}
        stroke-width={2}
        stroke-dasharray="14 14"
        opacity={0.7}
      />
      <StartLine />
      <ellipse
        cx={0}
        cy={0}
        rx={HALF_STRAIGHT * 0.55}
        ry={BEND_RADIUS * 0.28}
        fill={RACE.infieldDark}
        opacity={0.7}
      />
    </g>
  );
}

/** The checkered start strip across the road at the start of the bottom straight. */
function StartLine() {
  const rows = 6;
  const cell = ROAD_WIDTH / rows;
  return (
    <g transform={`translate(${-HALF_STRAIGHT} ${BEND_RADIUS - ROAD_WIDTH / 2})`}>
      {Array.from({ length: rows * 2 }, (_, i) => {
        const col = Math.floor(i / rows);
        const row = i % rows;
        return (
          <rect
            key={i}
            x={col * 5 - 5}
            y={row * cell}
            width={5}
            height={cell}
            fill={(col + row) % 2 === 0 ? RACE.stripe : PALETTE.ink}
          />
        );
      })}
    </g>
  );
}

export interface CarArtProps {
  colour: string;
  /** Three-tooth flame warning behind the car. */
  flames: boolean;
  /** Flame flicker phase, 0 or 1. */
  flicker: 0 | 1;
  spinning: boolean;
  own: boolean;
}

/** A small rounded car pointing along +x, with a cream roof stripe. */
export function CarArt({ colour, flames, flicker, spinning, own }: CarArtProps) {
  return (
    <g opacity={spinning ? 0.6 : 1}>
      {flames ? (
        <g data-testid="car-flames" transform={`translate(${-15} 0) scale(${flicker ? 1 : 0.8} 1)`}>
          <path d="M0 -7L-12 -9L-6 -3L-16 0L-6 3L-12 9L0 7Z" fill={RACE.flameOuter} />
          <path d="M0 -4L-7 -5L-3 -1.5L-10 0L-3 1.5L-7 5L0 4Z" fill={RACE.flameInner} />
        </g>
      ) : null}
      {own ? (
        <circle r={19} fill="none" stroke={PALETTE.paper} stroke-width={1.6} opacity={0.55} />
      ) : null}
      <rect x={-15} y={-8.5} width={30} height={17} rx={7} fill={colour} stroke={PALETTE.ink} />
      <rect x={-6} y={-8.5} width={13} height={17} fill={RACE.cream} opacity={0.9} />
      <rect x={-6} y={-3} width={13} height={6} rx={2} fill={colour} />
      <circle cx={12} cy={-4.5} r={1.6} fill={RACE.flameInner} />
      <circle cx={12} cy={4.5} r={1.6} fill={RACE.flameInner} />
    </g>
  );
}
