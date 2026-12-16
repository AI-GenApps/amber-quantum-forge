import type { Seat } from "@web-games/two-player-core";
import type { BowlView } from "@web-games/two-player-core/games/79-ten-pin-bowling";
import {
  BACK_WALL_Y,
  BALL_RADIUS,
  GUTTER_WIDTH,
  HEAD_PIN_Y,
  PIN_RADIUS,
  PIN_SLOTS,
  PLAY_HALF,
} from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { onLane } from "./geometry";

/** One pin as the lane draws it: where it is, and whether it stands or has just fallen. */
export interface LanePin {
  readonly slot: number;
  readonly x: number;
  readonly y: number;
  readonly standing: boolean;
}

/**
 * The pins of `who`'s lane. While that seat's ball runs they are the live pins (a pin that is not
 * standing but was on the lane when the roll began is shown fallen); otherwise the ones standing.
 */
export const lanePins = (view: BowlView, who: Seat): LanePin[] => {
  const before = view.standing[who];
  if (view.turnSeat === who && view.pins.length > 0) {
    return view.pins
      .filter((pin) => before[pin.slot] === true)
      .map((pin) => ({ slot: pin.slot, x: pin.x, y: pin.y, standing: pin.standing }));
  }
  return PIN_SLOTS.flatMap((slot, index) =>
    before[index] === true ? [{ slot: index, x: slot.x, y: slot.y, standing: true }] : [],
  );
};

export interface LaneProps {
  readonly seat: Seat;
  readonly testid: string;
  readonly pins: readonly LanePin[];
  /** The ball on its way, or null while it rests at the foul line. */
  readonly ball: { readonly x: number; readonly y: number } | null;
  /** Where the ball rests before the roll, lane units across. */
  readonly restX: number;
  readonly scale: number;
  readonly cx: number;
  readonly foulY: number;
  /** This lane belongs to the seat that is about to roll or rolling: its ball is lit. */
  readonly lit: boolean;
  readonly dim: boolean;
  readonly still: boolean;
  /** The fallen pins are being swept away. */
  readonly sweeping: boolean;
  /** Draw the board lines and arrows (the small lane leaves them out). */
  readonly detail: boolean;
}

const HALF = PLAY_HALF + GUTTER_WIDTH;
const ARROWS = [-10, -5, 0, 5, 10] as const;
const BOARDS = [-12, -9, -6, -3, 0, 3, 6, 9, 12] as const;

/** A plain blue ball with three small holes in the seat's colour. */
export function Ball({
  x,
  y,
  scale,
  seat,
  lit,
}: {
  x: number;
  y: number;
  scale: number;
  seat: Seat;
  lit: boolean;
}) {
  const r = BALL_RADIUS * scale;
  return (
    <g
      transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
      data-testid="ball"
      class={lit ? "bw-ball bw-ball--lit" : "bw-ball"}
    >
      {lit ? <circle r={r + 3} class="bw-ball__glow" /> : null}
      <circle r={r} class="bw-ball__body" />
      <circle cx={-r * 0.3} cy={-r * 0.35} r={r * 0.28} class="bw-ball__shine" />
      <circle
        cx={-r * 0.2}
        cy={r * 0.15}
        r={Math.max(1, r * 0.16)}
        class={`bw-hole bw-hole--${seat}`}
      />
      <circle
        cx={r * 0.25}
        cy={r * 0.05}
        r={Math.max(1, r * 0.16)}
        class={`bw-hole bw-hole--${seat}`}
      />
      <circle
        cx={r * 0.02}
        cy={r * 0.4}
        r={Math.max(1, r * 0.16)}
        class={`bw-hole bw-hole--${seat}`}
      />
    </g>
  );
}

/** A pin seen from above: a cream disc with a coral band and a cream cap. */
function Pin({ pin, scale, still }: { pin: LanePin; scale: number; still: boolean }) {
  const r = PIN_RADIUS * scale;
  const classes = pin.standing ? "bw-pin" : still ? "bw-pin bw-pin--gone" : "bw-pin bw-pin--down";
  return (
    <g
      data-testid={`pin-${pin.slot}`}
      data-standing={pin.standing ? "true" : "false"}
      class={classes}
    >
      <circle r={r} class="bw-pin__body" />
      <circle r={r * 0.62} class="bw-pin__band" />
      <circle r={r * 0.3} class="bw-pin__cap" />
    </g>
  );
}

/**
 * One lane seen from above, the foul line at the bottom and the pins at the far end: a timber lane
 * with a lighter middle, darker rounded gutters, the ten pins and the ball.
 */
export function Lane(props: LaneProps) {
  const { scale: s, cx, foulY } = props;
  const at = (x: number, y: number) => onLane(x, y, s, cx, foulY);
  const left = at(-HALF, BACK_WALL_Y + 6);
  const resting = props.ball === null;
  const ballAt = props.ball ? at(props.ball.x, props.ball.y) : at(props.restX, 0);
  return (
    <g
      data-testid={props.testid}
      data-dim={props.dim ? "true" : "false"}
      class={props.dim ? "bw-lane bw-lane--dim" : "bw-lane"}
    >
      <rect
        x={left.x}
        y={left.y}
        width={2 * HALF * s}
        height={(BACK_WALL_Y + 6 + 10) * s}
        rx={4 * s}
        class="bw-gutter"
      />
      <rect
        x={at(-PLAY_HALF, 0).x}
        y={at(0, BACK_WALL_Y).y}
        width={2 * PLAY_HALF * s}
        height={(BACK_WALL_Y + 10) * s}
        class="bw-wood"
      />
      <rect
        x={at(-6, 0).x}
        y={at(0, BACK_WALL_Y).y}
        width={12 * s}
        height={(BACK_WALL_Y + 10) * s}
        class="bw-wood bw-wood--mid"
      />
      <rect
        x={at(-PLAY_HALF, 0).x}
        y={at(0, BACK_WALL_Y).y}
        width={2 * PLAY_HALF * s}
        height={(BACK_WALL_Y - HEAD_PIN_Y + 8) * s}
        class="bw-deck"
      />
      {props.detail
        ? BOARDS.map((x) => (
            <line
              key={x}
              x1={at(x, -10).x}
              y1={at(x, -10).y}
              x2={at(x, BACK_WALL_Y).x}
              y2={at(x, BACK_WALL_Y).y}
              class="bw-board"
            />
          ))
        : null}
      {props.detail
        ? ARROWS.map((x) => {
            const tip = at(x, 38 + Math.abs(x) * 0.9);
            return <path key={x} d={`M${tip.x} ${tip.y - 7} l-3 9 h6 z`} class="bw-arrow" />;
          })
        : null}
      <line
        x1={at(-PLAY_HALF, 0).x}
        y1={at(0, 0).y}
        x2={at(PLAY_HALF, 0).x}
        y2={at(0, 0).y}
        class="bw-foul"
      />
      <rect
        x={at(-HALF, BACK_WALL_Y + 6).x}
        y={at(0, BACK_WALL_Y + 6).y}
        width={2 * HALF * s}
        height={6 * s}
        class="bw-wall"
      />
      {props.pins.map((pin) => {
        const place = at(pin.x, pin.y);
        return (
          <g key={pin.slot} transform={`translate(${place.x.toFixed(1)} ${place.y.toFixed(1)})`}>
            <Pin pin={pin} scale={s} still={props.still} />
          </g>
        );
      })}
      {props.sweeping && !props.still ? (
        <rect
          x={at(-PLAY_HALF, 0).x}
          y={at(0, HEAD_PIN_Y + 24).y}
          width={2 * PLAY_HALF * s}
          height={4 * s}
          rx={2 * s}
          class="bw-sweep"
          data-testid="sweep"
        />
      ) : null}
      <g data-resting={resting ? "true" : "false"}>
        <Ball x={ballAt.x} y={ballAt.y} scale={s} seat={props.seat} lit={props.lit && resting} />
      </g>
    </g>
  );
}
