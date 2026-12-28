import type { Seat } from "@web-games/two-player-core";
import { HALF_WIDTH, LAP, START_Y } from "@web-games/two-player-core/games/39-circuit-cars";
import { BARRIER_AT, CENTRE, START_LINE, stadiumPath, stadiumPoints } from "./field";

const TURN_HALF = `rotate(180 ${CENTRE.x} ${CENTRE.y})`;

/** Mown stripes, 10 units each, wider than the window so any region size is covered. */
const STRIPES = Array.from({ length: 24 }, (_, i) => i);

const OUTER = stadiumPoints(BARRIER_AT, 4.6);
const INNER = stadiumPoints(0 - BARRIER_AT, 4.6);
const TRACK = `${stadiumPath(HALF_WIDTH)} ${stadiumPath(0 - HALF_WIDTH)}`;

/** A stacked tyre seen from above: a dark ring with a light hub. */
const Tyre = ({ x, y }: { x: number; y: number }) => (
  <g class="cars-tyre">
    <circle class="cars-tyre__ring" cx={x} cy={y} r="2.1" />
    <circle class="cars-tyre__hub" cx={x} cy={y} r="0.85" />
  </g>
);

/** The chequered strip across the track: eight columns, two rows of small squares. */
const Chequers = () => (
  <g class="cars-start" data-testid="cars-start-line">
    {Array.from({ length: 16 }, (_, i) => {
      const col = i % 8;
      const row = Math.floor(i / 8);
      return (
        <rect
          key={i}
          class={(col + row) % 2 ? "cars-chequer cars-chequer--dark" : "cars-chequer"}
          x={START_LINE.x - START_LINE.half + col * 2}
          y={START_Y - 1.5 + row * 1.5}
          width="2"
          height="1.5"
        />
      );
    })}
  </g>
);

/**
 * The circuit in world units, with no text: mown grass, a slate stadium track with faint lane
 * edges and a chalk racing line, a tyre barrier on both edges, the chequered start strip. The
 * top seat's copy is turned half a turn here, the same way the core turns its cars.
 */
export function TrackArt({ seat }: { seat: Seat }) {
  return (
    <g
      class="cars-track"
      data-testid={`cars-track-${seat}`}
      data-lap={LAP.toFixed(0)}
      transform={seat === "p2" ? TURN_HALF : undefined}
    >
      {STRIPES.map((i) => (
        <rect
          key={i}
          class={i % 2 ? "cars-grass" : "cars-grass cars-grass--alt"}
          x="-30"
          y={-20 + i * 10}
          width="160"
          height="10"
        />
      ))}
      <path class="cars-asphalt" d={TRACK} fill-rule="evenodd" />
      <path class="cars-edge" d={stadiumPath(HALF_WIDTH - 1.2)} />
      <path class="cars-edge" d={stadiumPath(1.2 - HALF_WIDTH)} />
      <path class="cars-line" d={stadiumPath(0)} />
      {OUTER.map((p) => (
        <Tyre key={`o${p.x}-${p.y}`} x={p.x} y={p.y} />
      ))}
      {INNER.map((p) => (
        <Tyre key={`i${p.x}-${p.y}`} x={p.x} y={p.y} />
      ))}
      <Chequers />
    </g>
  );
}
