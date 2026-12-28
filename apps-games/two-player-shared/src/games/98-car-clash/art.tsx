import {
  ARENA_HEIGHT,
  ARENA_LENGTH,
  type CarView,
  HEAD_RADIUS,
  PLANK_PIVOT_X,
  PLANK_PIVOT_Y,
  WHEEL_RADIUS,
} from "@web-games/two-player-core/games/98-car-clash";
import {
  arenaPath,
  carTransform,
  PLANK,
  plankTransform,
  upY,
  VIEW,
  wavePath,
  wheelTurn,
} from "./frame";

const TOWERS = [
  { x: 14, w: 12, h: 24 },
  { x: 32, w: 9, h: 15 },
  { x: 52, w: 14, h: 30 },
  { x: 78, w: 10, h: 18 },
  { x: 96, w: 13, h: 27 },
  { x: 116, w: 9, h: 14 },
];

/**
 * The arena: a dusk-lit pill with soft tower silhouettes, a rounded rim, the seesaw plank on its
 * pivot and a wave strip under the floor. `drift` moves the waves; without it they stand still.
 */
export function Arena({ tick, drift }: { tick: number; drift: boolean }) {
  const shift = drift ? (tick * 0.25) % 20 : 0;
  return (
    <g class="cc-arena">
      <rect class="cc-backdrop" x={VIEW.x} y={VIEW.y} width={VIEW.width} height={VIEW.height} />
      <defs>
        <clipPath id="cc-pill">
          <path d={arenaPath()} />
        </clipPath>
      </defs>
      <path class="cc-sky" d={arenaPath()} />
      <g clip-path="url(#cc-pill)">
        <circle class="cc-moon" cx="108" cy="16" r="6" />
        {TOWERS.map((tower) => (
          <g key={tower.x}>
            <rect
              class="cc-tower"
              x={tower.x}
              y={ARENA_HEIGHT - tower.h}
              width={tower.w}
              height={tower.h}
              rx="2"
            />
            <rect
              class="cc-tower__lit"
              x={tower.x + 2}
              y={ARENA_HEIGHT - tower.h + 4}
              width="2"
              height="2"
            />
          </g>
        ))}
        <rect class="cc-floor" x="0" y={ARENA_HEIGHT - 2.5} width={ARENA_LENGTH} height="6" />
      </g>
      <path class="cc-rim" d={arenaPath()} />
      <path class="cc-wave cc-wave--back" d={wavePath(ARENA_HEIGHT + 6, 1.6, 7, shift)} />
      <path class="cc-wave" d={wavePath(ARENA_HEIGHT + 9, 1.8, 7, 20 - shift)} />
      <polygon
        class="cc-stand"
        points={`${PLANK_PIVOT_X - 4},${ARENA_HEIGHT} ${PLANK_PIVOT_X + 4},${ARENA_HEIGHT} ${PLANK_PIVOT_X},${upY(PLANK_PIVOT_Y)}`}
      />
    </g>
  );
}

/** The seesaw plank: a wooden board with a round pivot cap; it rocks about the pivot. */
export function Plank({ angle, testId }: { angle: number; testId: string }) {
  return (
    <g
      class="cc-plank"
      data-testid={testId}
      data-angle={angle.toFixed(3)}
      transform={plankTransform(angle)}
    >
      <rect
        class="cc-plank__board"
        x={PLANK.x}
        y={PLANK.y}
        width={PLANK.width}
        height={PLANK.height}
        rx="1.5"
      />
      <line
        class="cc-plank__grain"
        x1={PLANK.x + 3}
        y1={PLANK.y + 1.4}
        x2={PLANK.x + PLANK.width - 3}
        y2={PLANK.y + 1.4}
      />
      <circle class="cc-plank__cap" cx={PLANK_PIVOT_X} cy={upY(PLANK_PIVOT_Y)} r="2.4" />
      <circle class="cc-plank__pin" cx={PLANK_PIVOT_X} cy={upY(PLANK_PIVOT_Y)} r="0.8" />
    </g>
  );
}

const SPOKES = [0, 60, 120];

const Wheel = ({ x, turn }: { x: number; turn: number }) => (
  <g transform={`translate(${x} 2.5)`}>
    <circle class="cc-wheel" r={WHEEL_RADIUS} />
    <g transform={`rotate(${turn.toFixed(0)})`}>
      {SPOKES.map((deg) => (
        <line
          key={deg}
          class="cc-wheel__spoke"
          x1="-1.9"
          y1="0"
          x2="1.9"
          y2="0"
          transform={`rotate(${deg})`}
        />
      ))}
    </g>
    <circle class="cc-wheel__hub" r="0.9" />
  </g>
);

/**
 * A chunky toy car in its seat's colour: a slab body with a hood, a pale windscreen stripe, big
 * round wheels, a lamp, and a small round driver head on a stalk (no face). A puff of smoke trails
 * the exhaust while it drives. The head is the part the rival aims for.
 */
export function Car({
  car,
  colour,
  testId,
  motion,
  tick,
}: {
  car: CarView;
  colour: string;
  testId: string;
  motion: boolean;
  tick: number;
}) {
  const turn = motion ? wheelTurn(car.x) : 0;
  const puff = (tick % 12) / 12;
  return (
    <g
      class="cc-car"
      data-testid={testId}
      data-x={car.x.toFixed(2)}
      data-y={car.y.toFixed(2)}
      data-angle={car.a.toFixed(3)}
      data-grounded={car.grounded ? "true" : "false"}
      data-driving={car.driving ? "true" : "false"}
      transform={carTransform(car)}
    >
      {motion && car.driving && car.grounded ? (
        <g class="cc-smoke" data-testid={`${testId}-smoke`}>
          <circle
            cx={-10.5 - puff * 5}
            cy={1 - puff * 2}
            r={1.1 + puff * 1.4}
            style={{ opacity: 0.55 - puff * 0.5 }}
          />
          <circle
            cx={-11.5 - ((puff + 0.5) % 1) * 5}
            cy={1 - ((puff + 0.5) % 1) * 2}
            r={1.1 + ((puff + 0.5) % 1) * 1.4}
            style={{ opacity: 0.55 - ((puff + 0.5) % 1) * 0.5 }}
          />
        </g>
      ) : null}
      <rect class="cc-car__spoiler" x="-10" y="-5.6" width="4.5" height="1.3" rx="0.6" />
      <path
        class="cc-car__body"
        d="M-9.5 2.2V-2.2Q-9.5 -3.4 -8.2 -3.4H3Q6 -3.4 7.6 -1.8L9.2 -0.4Q9.8 0.2 9.8 1V2.2Z"
        style={{ fill: colour }}
      />
      <path class="cc-car__glass" d="M0.5 -3.4H3Q5 -3.4 6.2 -2.4L4.6 -0.8H0.5Z" />
      <line class="cc-car__stripe" x1="-8" y1="0.6" x2="3" y2="0.6" />
      <rect class="cc-car__pipe" x="-10.6" y="0.2" width="1.6" height="1.2" rx="0.5" />
      <circle class="cc-car__lamp" cx="9" cy="-0.1" r="0.9" />
      <Wheel x={-5} turn={turn} />
      <Wheel x={5} turn={turn} />
      <line class="cc-car__stalk" x1="0" y1="-3.4" x2="0" y2={-6.5 + HEAD_RADIUS - 0.6} />
      <circle class="cc-car__head" cx="0" cy="-6.5" r={HEAD_RADIUS} />
      <circle class="cc-car__helmet" cx="0" cy="-6.5" r={HEAD_RADIUS} style={{ stroke: colour }} />
      <circle class="cc-car__headshine" cx="-1" cy="-7.6" r="0.7" />
    </g>
  );
}

/** A star-burst at a head that was hit: eight spikes that open out, plain when motion is reduced. */
export function Burst({
  x,
  y,
  open,
  testId,
}: {
  x: number;
  y: number;
  open: number;
  testId: string;
}) {
  const inner = 2.4;
  const outer = 5 + open * 5;
  const points = Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / 8;
    return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`;
  }).join(" ");
  return (
    <g
      class="cc-burst"
      data-testid={testId}
      transform={`translate(${x.toFixed(2)} ${upY(y).toFixed(2)})`}
    >
      <polygon class="cc-burst__star" points={points} />
      <circle class="cc-burst__core" r="2" />
    </g>
  );
}
