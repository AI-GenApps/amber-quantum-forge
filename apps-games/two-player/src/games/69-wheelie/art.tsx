import type { Seat } from "@web-games/two-player-core";
import {
  BUTTON,
  CANVAS,
  GAUGE,
  gaugeY,
  type Pedal,
  REAR_X,
  ROAD_Y,
  SCENE,
  SEAT_COLOUR,
  SEAT_SOFT,
  ZONES,
} from "./frame";

/** Sky, two hill lines, the grey road with a butter edge line and moving dashes, and the dark ground. */
export function Scene({ tick, still }: { tick: number; still: boolean }) {
  const shift = still ? 0 : (tick * 3) % 60;
  return (
    <g data-testid="wheelie-scene">
      <rect
        x={-300}
        y={-300}
        width={CANVAS.width + 600}
        height={ROAD_Y + 300}
        fill={SCENE.skyTop}
      />
      <rect
        x={-300}
        y={ROAD_Y - 110}
        width={CANVAS.width + 600}
        height={110}
        fill={SCENE.skyLow}
        opacity={0.6}
      />
      <path
        d={`M-40 ${ROAD_Y} L-40 ${ROAD_Y - 50} Q50 ${ROAD_Y - 110} 140 ${ROAD_Y - 52} T300 ${ROAD_Y - 60} T${CANVAS.width + 60} ${ROAD_Y - 40} L${CANVAS.width + 60} ${ROAD_Y} Z`}
        fill={SCENE.hillFar}
      />
      <path
        d={`M-40 ${ROAD_Y} L-40 ${ROAD_Y - 22} Q80 ${ROAD_Y - 60} 190 ${ROAD_Y - 20} T${CANVAS.width + 60} ${ROAD_Y - 24} L${CANVAS.width + 60} ${ROAD_Y} Z`}
        fill={SCENE.hillNear}
      />
      <rect x={-300} y={ROAD_Y} width={CANVAS.width + 600} height={44} fill={SCENE.road} />
      <rect x={-300} y={ROAD_Y} width={CANVAS.width + 600} height={4} fill={SCENE.roadEdge} />
      {Array.from({ length: 9 }, (_, index) => (
        <rect
          key={index}
          x={-60 + index * 60 - shift}
          y={ROAD_Y + 24}
          width={28}
          height={4}
          rx={2}
          fill={SCENE.roadEdge}
          opacity={0.65}
        />
      ))}
      <rect x={-300} y={ROAD_Y + 44} width={CANVAS.width + 600} height={600} fill={SCENE.ground} />
    </g>
  );
}

function Wheel({ cx }: { cx: number }) {
  return (
    <g>
      <circle cx={cx} cy={-22} r={22} fill={SCENE.tyre} />
      <circle
        cx={cx}
        cy={-22}
        r={14}
        fill="none"
        stroke={SCENE.metal}
        stroke-width={2.2}
        stroke-dasharray="5 4"
      />
      <circle cx={cx} cy={-22} r={4} fill={SCENE.metal} />
    </g>
  );
}

export interface BikeArtProps {
  seat: Seat;
  /** Nose-up pitch in degrees. */
  angle: number;
  /** Where the rear tyre touches the road. */
  x: number;
  y: number;
  scale?: number;
  testId: string;
  phase: string;
}

/** A side-view dirt bike facing right, built from rounded shapes, tipped about its rear tyre. */
export function BikeArt({ seat, angle, x, y, scale = 1, testId, phase }: BikeArtProps) {
  const colour = SEAT_COLOUR[seat];
  const soft = SEAT_SOFT[seat];
  return (
    <g
      data-testid={testId}
      data-angle={Math.round(angle)}
      data-phase={phase}
      transform={`translate(${x} ${y}) scale(${scale}) rotate(${-angle})`}
    >
      <ellipse cx={48} cy={2} rx={70} ry={4} fill="#000" opacity={0.2} />
      <Wheel cx={0} />
      <Wheel cx={96} />
      <path
        d="M0 -22 L40 -32 L58 -30"
        fill="none"
        stroke={SCENE.metal}
        stroke-width={5}
        stroke-linecap="round"
      />
      <path
        d="M80 -62 L96 -22"
        fill="none"
        stroke={SCENE.metal}
        stroke-width={5}
        stroke-linecap="round"
      />
      <path
        d="M72 -64 L86 -66"
        fill="none"
        stroke="#2A2D4A"
        stroke-width={5}
        stroke-linecap="round"
      />
      <rect x={30} y={-62} width={46} height={22} rx={10} fill={colour} />
      <rect x={4} y={-54} width={34} height={9} rx={4.5} fill="#2A2D4A" />
      <path d="M34 -40 L58 -30" stroke="#2A2D4A" stroke-width={7} stroke-linecap="round" />
      <path
        d="M22 -52 Q30 -76 46 -92"
        fill="none"
        stroke={colour}
        stroke-width={14}
        stroke-linecap="round"
      />
      <path d="M44 -88 L72 -68" fill="none" stroke={soft} stroke-width={6} stroke-linecap="round" />
      <path
        d="M26 -50 L44 -36 L40 -26"
        fill="none"
        stroke="#2A2D4A"
        stroke-width={7}
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx={52} cy={-106} r={12} fill={colour} />
      <path d="M52 -110 L65 -110 Q65 -101 56 -100 L52 -100 Z" fill="#F4F1FA" opacity={0.9} />
    </g>
  );
}

/** The bar gauge: the 20 to 70 degree balance band, the lift line, the loop-out line and a needle. */
export function Gauge({ angle, seat }: { angle: number; seat: Seat }) {
  const { x } = GAUGE;
  return (
    <g data-testid="wheelie-gauge" data-angle={Math.round(angle)}>
      <rect
        x={x - 9}
        y={GAUGE.top - 8}
        width={18}
        height={GAUGE.bottom - GAUGE.top + 16}
        rx={9}
        fill="#14162B"
        opacity={0.7}
      />
      <rect
        x={x - 6}
        y={gaugeY(ZONES.high)}
        width={12}
        height={gaugeY(ZONES.low) - gaugeY(ZONES.high)}
        rx={6}
        fill="#2EC4B6"
        opacity={0.75}
      />
      <line
        x1={x - 14}
        x2={x + 14}
        y1={gaugeY(ZONES.pivot)}
        y2={gaugeY(ZONES.pivot)}
        stroke="#FFD166"
        stroke-width={2}
      />
      <line
        x1={x - 12}
        x2={x + 12}
        y1={gaugeY(ZONES.lift)}
        y2={gaugeY(ZONES.lift)}
        stroke="#F4F1FA"
        stroke-width={1.5}
        stroke-dasharray="3 3"
      />
      <line
        x1={x - 12}
        x2={x + 12}
        y1={gaugeY(ZONES.loop)}
        y2={gaugeY(ZONES.loop)}
        stroke="#FF6B57"
        stroke-width={2}
      />
      <path
        d={`M${x - 16} ${gaugeY(angle) - 7} L${x - 5} ${gaugeY(angle)} L${x - 16} ${gaugeY(angle) + 7} Z`}
        fill={SEAT_COLOUR[seat]}
        stroke="#F4F1FA"
        stroke-width={1.5}
        stroke-linejoin="round"
      />
    </g>
  );
}

export interface PadProps {
  pedal: Pedal;
  pressed: boolean;
  seat: Seat;
  testId: string;
}

/** A plain round pad with a short triangle: down for the brake, up for the throttle. */
export function PedalPad({ pedal, pressed, seat, testId }: PadProps) {
  const at = BUTTON[pedal];
  const up = pedal === "throttle";
  const mark = up ? "M0 -16 L15 10 L-15 10 Z" : "M0 16 L15 -10 L-15 -10 Z";
  return (
    <g
      data-testid={testId}
      data-pressed={pressed ? "true" : "false"}
      transform={`translate(${at.x} ${at.y})`}
    >
      <circle r={BUTTON.radius + 6} fill="#14162B" opacity={0.5} />
      <circle
        r={BUTTON.radius}
        fill={pressed ? SEAT_COLOUR[seat] : "#2A2D4A"}
        stroke={SEAT_COLOUR[seat]}
        stroke-width={4}
      />
      <path d={mark} fill={pressed ? "#14162B" : "#F4F1FA"} stroke-linejoin="round" />
      <text
        y={BUTTON.radius - 12}
        text-anchor="middle"
        font-size={11}
        font-weight={800}
        letter-spacing={1.2}
        fill={pressed ? "#14162B" : "#A9ABCB"}
      >
        {up ? "THROTTLE" : "BRAKE"}
      </text>
    </g>
  );
}

export const OWN_BIKE = { x: REAR_X, y: ROAD_Y + 38 } as const;
