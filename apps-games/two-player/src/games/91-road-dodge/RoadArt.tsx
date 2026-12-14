import {
  blockedLanes,
  CAR,
  LANE_W,
  laneX,
  obstacleAt,
  ROAD_LEFT,
  ROAD_RIGHT,
  ROW_H,
  STAGE,
} from "./road";

/** The dusk road: sand verges with teal bushes, a grey three-lane road, butter dashes and soft crossings. */
export function Scenery({ offset }: { offset: number }) {
  const dash = -(offset % 36);
  const bush = (k: number): number => ((k * 130 + offset) % (STAGE.height + 130)) - 60;
  const crossing = (offset % 560) - 40;
  return (
    <g>
      <rect class="rd-sand" x="-300" y="-100" width="990" height="600" />
      <rect class="rd-road" x={ROAD_LEFT} y="-100" width={3 * LANE_W} height="600" />
      <line class="rd-edge" x1={ROAD_LEFT} x2={ROAD_LEFT} y1="-100" y2="500" />
      <line class="rd-edge" x1={ROAD_RIGHT} x2={ROAD_RIGHT} y1="-100" y2="500" />
      {[1, 2].map((n) => (
        <line
          key={n}
          class="rd-dash"
          x1={ROAD_LEFT + n * LANE_W}
          x2={ROAD_LEFT + n * LANE_W}
          y1="-100"
          y2="500"
          stroke-dashoffset={dash}
        />
      ))}
      <g class="rd-crossing" transform={`translate(0 ${crossing})`}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
          <rect key={n} x={ROAD_LEFT + 6 + n * 19.5} y="0" width="11" height="24" rx="2" />
        ))}
      </g>
      {[0, 1, 2, 3].map((k) => (
        <g key={k}>
          <circle class="rd-bush" cx="36" cy={bush(k)} r="17" />
          <circle class="rd-bush rd-bush--light" cx="46" cy={bush(k) - 7} r="10" />
          <circle class="rd-bush" cx={STAGE.width - 36} cy={bush(k) + 64} r="15" />
          <circle class="rd-bush rd-bush--light" cx={STAGE.width - 46} cy={bush(k) + 57} r="9" />
        </g>
      ))}
    </g>
  );
}

/** One blocked lane of a row: a stack of striped barrels or a coral barrier. */
export function Block({ kind, lane }: { kind: "barrels" | "barrier"; lane: number }) {
  const cx = laneX(lane);
  if (kind === "barrier") {
    return (
      <g class="rd-barrier" data-testid="road-barrier">
        <rect
          class="rd-barrier__bar"
          x={cx - 33}
          y={-ROW_H / 2 + 4}
          width="66"
          height={ROW_H - 8}
          rx="6"
        />
        {[-24, -8, 8, 24].map((x) => (
          <path
            key={x}
            class="rd-barrier__stripe"
            d={`M${cx + x - 5} ${ROW_H / 2 - 6} l8 -${ROW_H - 12}`}
          />
        ))}
      </g>
    );
  }
  return (
    <g class="rd-barrels" data-testid="road-barrels">
      {[-19, 0, 19].map((x) => (
        <g key={x}>
          <circle class="rd-barrel" cx={cx + x} cy={x === 0 ? -2 : 3} r="11.5" />
          <path class="rd-barrel__band" d={`M${cx + x - 10} ${x === 0 ? -2 : 3} h20`} />
          <circle class="rd-barrel__top" cx={cx + x} cy={x === 0 ? -2 : 3} r="4" />
        </g>
      ))}
    </g>
  );
}

export function Row({ id, mask, y, fade }: { id: number; mask: number; y: number; fade: number }) {
  return (
    <g data-testid="road-row" data-mask={mask} transform={`translate(0 ${y})`} opacity={fade}>
      {blockedLanes(mask).map((lane) => (
        <Block key={lane} kind={obstacleAt(id, lane)} lane={lane} />
      ))}
    </g>
  );
}

/** A small rounded cab in the seat colour with four dark wheels and a butter stripe. */
export function Car({
  x,
  y,
  colour,
  crashed,
}: {
  x: number;
  y: number;
  colour: string;
  crashed: boolean;
}) {
  const hw = CAR.w / 2;
  const hh = CAR.h / 2;
  return (
    <g
      class={`rd-car${crashed ? " rd-car--crashed" : ""}`}
      data-testid="road-car"
      style={{ transform: `translate(${x}px, ${y}px) rotate(${crashed ? 14 : 0}deg)` }}
    >
      <ellipse class="rd-car__shadow" cx="3" cy="5" rx={hw + 3} ry={hh} />
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => (
          <rect
            key={`${sx}${sy}`}
            class="rd-car__wheel"
            x={sx * (hw + 1) - 4}
            y={sy * (hh - 14) - 8}
            width="8"
            height="16"
            rx="3"
          />
        )),
      )}
      <rect
        class="rd-car__body"
        x={-hw}
        y={-hh}
        width={CAR.w}
        height={CAR.h}
        rx="13"
        fill={colour}
      />
      <rect class="rd-car__stripe" x="-4" y={-hh + 3} width="8" height={CAR.h - 6} rx="3" />
      <rect class="rd-car__glass" x={-hw + 6} y="-10" width={CAR.w - 12} height="17" rx="6" />
    </g>
  );
}

/** Two slanted skid marks behind a car that is changing lane. */
export function Skid({ from, to, y }: { from: number; to: number; y: number }) {
  return (
    <g class="rd-skid" data-testid="road-skid">
      {[-9, 9].map((dx) => (
        <path key={dx} d={`M${from + dx} ${y + 34} L${to + dx} ${y + 12}`} />
      ))}
    </g>
  );
}

/** Smoke and a spark on the car that hit something. */
export function CrashPuff({ x, y, since }: { x: number; y: number; since: number }) {
  const t = Math.min(1, since / 50);
  return (
    <g class="rd-crash" data-testid="road-crash">
      <circle
        class="rd-smoke"
        cx={x - 10}
        cy={y - 26 - 30 * t}
        r={10 + 10 * t}
        opacity={0.85 - 0.5 * t}
      />
      <circle
        class="rd-smoke"
        cx={x + 8}
        cy={y - 32 - 40 * t}
        r={8 + 12 * t}
        opacity={0.8 - 0.5 * t}
      />
      <circle class="rd-smoke" cx={x} cy={y - 40 - 55 * t} r={6 + 12 * t} opacity={0.7 - 0.5 * t} />
      <path
        class="rd-spark"
        d={`M${x - 22} ${y - 8} l-8 -6 M${x + 22} ${y - 10} l9 -5 M${x} ${y - 36} v-10`}
        opacity={1 - t}
      />
    </g>
  );
}

/** Faint arrows on the verges that show where the left and right pads are. */
export function PadHints() {
  return (
    <g class="rd-hints">
      <path d="M52 340 l-14 10 l14 10" />
      <path d={`M${STAGE.width - 52} 340 l14 10 l-14 10`} />
    </g>
  );
}
