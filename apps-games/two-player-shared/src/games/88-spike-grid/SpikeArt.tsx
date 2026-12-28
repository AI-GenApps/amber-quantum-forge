import {
  type HopperView,
  type Line,
  SIZE,
  type Tile,
  type WaveView,
} from "@web-games/two-player-core/games/88-spike-grid";
import {
  coveredCount,
  hopperPlace,
  type LinePlace,
  MARGIN,
  placeOf,
  reachOf,
  stripPath,
  warningLevel,
} from "./floor";

const tiles = Array.from({ length: SIZE * SIZE }, (_, i) => ({
  col: i % SIZE,
  row: Math.floor(i / SIZE),
}));

/** The slate frame, a checker of two warm tiles and the grooves between them. */
export function Floor() {
  return (
    <g>
      <rect
        class="spike-frame"
        x={-0.3}
        y={-0.3}
        width={SIZE + 0.6}
        height={SIZE + 0.6}
        rx="0.25"
      />
      {tiles.map((tile) => (
        <rect
          key={`${tile.col}-${tile.row}`}
          class={
            (tile.col + tile.row) % 2 === 0
              ? "spike-tile spike-tile--a"
              : "spike-tile spike-tile--b"
          }
          x={tile.col + 0.03}
          y={tile.row + 0.03}
          width="0.94"
          height="0.94"
          rx="0.08"
        />
      ))}
    </g>
  );
}

/** A rounded slate block with a soft bevel: the tile behind it is safe. */
export function Stone({ tile }: { tile: Tile }) {
  const x = tile.col + 0.1;
  const y = tile.row + 0.1;
  return (
    <g data-testid="spike-stone" data-col={tile.col} data-row={tile.row}>
      <rect class="spike-stone" x={x} y={y + 0.06} width="0.8" height="0.8" rx="0.2" />
      <rect class="spike-stone spike-stone--top" x={x} y={y} width="0.8" height="0.72" rx="0.2" />
      <path
        class="spike-stone__shine"
        d={`M${x + 0.14} ${y + 0.3}Q${x + 0.16} ${y + 0.16} ${x + 0.32} ${y + 0.14}`}
      />
    </g>
  );
}

/** The danger tint on tiles in their warning, stronger as the spikes get ready. */
export function Danger({ waves, pulse }: { waves: readonly WaveView[]; pulse: boolean }) {
  return (
    <g>
      {waves
        .filter((wave) => wave.phase === "telegraph")
        .flatMap((wave) =>
          wave.danger.map((tile) => (
            <rect
              key={`${wave.id}-${tile.col}-${tile.row}`}
              class={pulse ? "spike-danger spike-danger--pulse" : "spike-danger"}
              data-testid="spike-danger"
              x={tile.col + 0.03}
              y={tile.row + 0.03}
              width="0.94"
              height="0.94"
              rx="0.08"
              style={{ opacity: 0.22 + 0.5 * warningLevel(wave.left) }}
            />
          )),
        )}
    </g>
  );
}

const origin = (place: LinePlace): string =>
  `translate(${place.x} ${place.y}) rotate(${place.turn})`;

/** Small chevrons on the floor at the edge a line's spikes will come from. */
export function Warning({ line, left, id }: { line: Line; left: number; id: number }) {
  const place = placeOf(line);
  const show = left > 0;
  if (!show) return null;
  return (
    <g class="spike-chevrons" data-testid="spike-warning" data-wave={id} transform={origin(place)}>
      <path class="spike-chevron" d="M0.12 -0.2L0.34 0L0.12 0.2Z" />
      <path class="spike-chevron" d="M0.42 -0.2L0.64 0L0.42 0.2Z" />
    </g>
  );
}

/** The bronze bar with pale points that slides in from the frame along a line and holds. */
export function Strip({
  line,
  wave,
  stones,
}: {
  line: Line;
  wave: WaveView;
  stones: readonly Tile[];
}) {
  const reach = reachOf(line, stones).length;
  const covered = coveredCount(wave.phase, wave.left, reach);
  if (covered === 0) return null;
  const place = placeOf(line);
  return (
    <g transform={origin(place)} data-testid="spike-strip" data-covered={covered}>
      <rect
        class="spike-bar"
        x={-MARGIN + 0.1}
        y="-0.15"
        width={covered + MARGIN - 0.1}
        height="0.3"
        rx="0.1"
      />
      <path class="spike-points" d={stripPath(covered)} />
    </g>
  );
}

interface HopperProps {
  hopper: HopperView;
  colour: string;
  struck: boolean;
  motion: boolean;
  testId: string;
}

/** A round-headed hopper in a seat colour; it arcs a little between tiles and goes dizzy when hit. */
export function Hopper({ hopper, colour, struck, motion, testId }: HopperProps) {
  const place = hopperPlace(hopper);
  const arc = motion ? Math.sin(Math.PI * place.progress) * 0.22 : 0;
  const x = place.x;
  const y = place.y - arc;
  return (
    <g
      data-testid={testId}
      data-col={hopper.col}
      data-row={hopper.row}
      data-hopping={hopper.hop ? "true" : "false"}
      data-struck={struck ? "true" : "false"}
      data-x={place.x.toFixed(3)}
      data-y={place.y.toFixed(3)}
    >
      <ellipse
        class="spike-shadow"
        cx={place.x}
        cy={place.y + 0.3}
        rx={0.27 - arc * 0.4}
        ry="0.08"
      />
      <ellipse
        class="spike-hop-body"
        cx={x}
        cy={y + 0.1}
        rx="0.25"
        ry="0.22"
        style={{ fill: colour }}
      />
      <circle class="spike-hop-head" cx={x} cy={y - 0.12} r="0.23" style={{ fill: colour }} />
      <ellipse class="spike-hop-foot" cx={x - 0.12} cy={y + 0.3} rx="0.1" ry="0.06" />
      <ellipse class="spike-hop-foot" cx={x + 0.12} cy={y + 0.3} rx="0.1" ry="0.06" />
      {struck ? (
        <g class="spike-dizzy">
          <path
            d={`M${x - 0.16} ${y - 0.2}l0.1 0.1m0 -0.1l-0.1 0.1M${x + 0.06} ${y - 0.2}l0.1 0.1m0 -0.1l-0.1 0.1`}
          />
        </g>
      ) : (
        <g>
          <circle class="spike-eye" cx={x - 0.09} cy={y - 0.15} r="0.07" />
          <circle class="spike-eye" cx={x + 0.09} cy={y - 0.15} r="0.07" />
          <circle class="spike-pupil" cx={x - 0.09} cy={y - 0.14} r="0.035" />
          <circle class="spike-pupil" cx={x + 0.09} cy={y - 0.14} r="0.035" />
        </g>
      )}
    </g>
  );
}
