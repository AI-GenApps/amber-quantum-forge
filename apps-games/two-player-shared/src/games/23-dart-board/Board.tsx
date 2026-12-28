import {
  BOARD_RADIUS,
  BULL_EDGE,
  OUTER_BULL_EDGE,
  SECTOR_COUNT,
  SECTOR_ORDER,
  SINGLE_INNER_EDGE,
  SINGLE_OUTER_EDGE,
  TREBLE_EDGE,
} from "@web-games/two-player-core/games/23-dart-board";
import { BAND_Y, BOARD_X, BOARD_Y, SCALE, VIEW_H, VIEW_W } from "./geometry";

const point = (radius: number, angle: number): string =>
  `${(BOARD_X + radius * SCALE * Math.sin(angle)).toFixed(2)} ${(BOARD_Y - radius * SCALE * Math.cos(angle)).toFixed(2)}`;

/** An annular wedge between two radii (board units) and two angles (clockwise from the top). */
const wedge = (inner: number, outer: number, from: number, to: number): string =>
  `M${point(outer, from)} A${outer * SCALE} ${outer * SCALE} 0 0 1 ${point(outer, to)} L${point(inner, to)} A${inner * SCALE} ${inner * SCALE} 0 0 0 ${point(inner, from)} Z`;

const STEP = (2 * Math.PI) / SECTOR_COUNT;

interface Wedge {
  readonly key: string;
  readonly d: string;
  readonly tone: string;
}

/** Every wedge of the board, built once: singles cream and charcoal, rings coral and teal. */
const WEDGES: readonly Wedge[] = SECTOR_ORDER.flatMap((sector, slot) => {
  const from = slot * STEP - STEP / 2;
  const to = from + STEP;
  const single = slot % 2 === 0 ? "cream" : "char";
  const ring = slot % 2 === 0 ? "coral" : "teal";
  return [
    { key: `in-${sector}`, d: wedge(OUTER_BULL_EDGE, SINGLE_INNER_EDGE, from, to), tone: single },
    { key: `tr-${sector}`, d: wedge(SINGLE_INNER_EDGE, TREBLE_EDGE, from, to), tone: ring },
    { key: `out-${sector}`, d: wedge(TREBLE_EDGE, SINGLE_OUTER_EDGE, from, to), tone: single },
    { key: `dbl-${sector}`, d: wedge(SINGLE_OUTER_EDGE, BOARD_RADIUS, from, to), tone: ring },
    {
      key: `wire-${sector}`,
      d: `M${point(OUTER_BULL_EDGE, from)} L${point(BOARD_RADIUS, from)}`,
      tone: "wire",
    },
  ];
});

const NUMBER_RADIUS = BOARD_RADIUS + 5.4;

/** A warm cork wall with soft vertical stripes behind the board. */
export function Wall() {
  return (
    <g data-testid="wall">
      <rect width={VIEW_W} height={VIEW_H} class="db-wall" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={i * 52 + 12} width="26" height={BAND_Y} class="db-wall__stripe" />
      ))}
      <rect y={BAND_Y - 14} width={VIEW_W} height="14" class="db-wall__skirt" />
    </g>
  );
}

/**
 * The dart board: cream and charcoal wedges, coral and teal treble and double rings, a teal outer
 * bull and a gold bull, with the numbers printed round the rim in our own order.
 */
export function Board() {
  return (
    <g data-testid="board">
      <circle cx={BOARD_X} cy={BOARD_Y} r={(NUMBER_RADIUS + 4.6) * SCALE} class="db-case" />
      <circle cx={BOARD_X} cy={BOARD_Y} r={(NUMBER_RADIUS + 1.4) * SCALE} class="db-rim" />
      {WEDGES.map((w) => (
        <path key={w.key} d={w.d} class={`db-w db-w--${w.tone}`} />
      ))}
      <circle cx={BOARD_X} cy={BOARD_Y} r={OUTER_BULL_EDGE * SCALE} class="db-outer-bull" />
      <circle cx={BOARD_X} cy={BOARD_Y} r={BULL_EDGE * SCALE} class="db-bull" data-testid="bull" />
      {SECTOR_ORDER.map((sector, slot) => {
        const angle = slot * STEP;
        return (
          <text
            key={sector}
            x={BOARD_X + NUMBER_RADIUS * SCALE * Math.sin(angle)}
            y={BOARD_Y - NUMBER_RADIUS * SCALE * Math.cos(angle) + 8}
            text-anchor="middle"
            class="db-number"
          >
            {sector}
          </text>
        );
      })}
    </g>
  );
}
