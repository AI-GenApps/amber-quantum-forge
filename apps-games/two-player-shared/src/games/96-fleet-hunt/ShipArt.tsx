import type { Seat } from "@web-games/two-player-core";
import type { Ship } from "@web-games/two-player-core/games/96-fleet-hunt";
import { sprite } from "../../themes/sprites";

type HullState = "afloat" | "sunk" | "ghost" | "bad";

export interface ShipArtProps {
  ship: Ship;
  /** Top-left of the grid the ship lies on, and the side of one cell. */
  left: number;
  top: number;
  cell: number;
  owner: Seat;
  state?: HullState;
  testId?: string;
}

/** The hull outline in a horizontal frame, bow to the right: `length` cells long, `t` thick. */
const hullPath = (length: number, t: number): string => {
  const l = length * t;
  const a = t * 0.16;
  const b = t * 0.84;
  const bow = t * 0.5;
  const s = t * 0.1;
  return `M${s} ${a} L${l - bow} ${a} L${l - s} ${t / 2} L${l - bow} ${b} L${s} ${b} Z`;
};

/**
 * One ship, drawn in code: a pointed hull in off-white with a deck stripe in the seat's colour,
 * a butter keel line and a few cabin blocks. Vertical ships are the same art turned a quarter.
 */
export function ShipArt({ ship, left, top, cell, owner, state = "afloat", testId }: ShipArtProps) {
  const t = cell;
  const href = state === "afloat" ? sprite("96-fleet-hunt", owner) : undefined;
  const l = ship.length * t;
  const x = left + ship.col * cell;
  const y = top + ship.row * cell;
  const turn = ship.horizontal ? `translate(${x} ${y})` : `translate(${x + t} ${y}) rotate(90)`;
  const cabins = Math.max(1, ship.length - 1);
  return (
    <g
      class={`fh-ship fh-ship--${owner} fh-ship--${state}`}
      transform={turn}
      data-testid={testId}
      data-length={ship.length}
      data-row={ship.row}
      data-col={ship.col}
      data-horizontal={ship.horizontal ? "true" : "false"}
    >
      <path class="fh-ship__hull" d={hullPath(ship.length, t)} />
      <rect
        class="fh-ship__stripe"
        x={t * 0.2}
        y={t * 0.42}
        width={l - t * 0.95}
        height={t * 0.16}
        rx={t * 0.08}
      />
      {Array.from({ length: cabins }, (_, i) => (
        <rect
          key={i}
          class="fh-ship__cabin"
          x={t * (0.3 + i * ((ship.length - 1.6) / cabins))}
          y={t * 0.3}
          width={t * 0.28}
          height={t * 0.4}
          rx={t * 0.06}
        />
      ))}
      {href && <image href={href} x={l - t * 0.9} y={t * 0.1} width={t * 0.8} height={t * 0.8} />}
      <path class="fh-ship__keel" d={`M${t * 0.18} ${t * 0.84} L${l - t * 0.55} ${t * 0.84}`} />
    </g>
  );
}

/** An eight-point starburst around (cx, cy), for a hit. */
export const burstPath = (cx: number, cy: number, r: number): string => {
  const points: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = (Math.PI * i) / 8 - Math.PI / 2;
    const radius = i % 2 === 0 ? r : r * 0.48;
    points.push(
      `${(cx + Math.cos(angle) * radius).toFixed(2)} ${(cy + Math.sin(angle) * radius).toFixed(2)}`,
    );
  }
  return `M${points.join(" L")} Z`;
};
