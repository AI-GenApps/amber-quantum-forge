import type { Seat } from "@web-games/two-player-core";
import { COURT_L, COURT_W, NET_Y } from "@web-games/two-player-core/games/46-crab-volley";
import { WORLD } from "./frame";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
const SHELL_DARK = { p1: "#C9402F", p2: "#2F72CC" } as const;

/** The sand, the chalk border, the pale blue net band with its posts and the rope mesh. */
export function Court({ seat, online = false }: { seat: Seat; online?: boolean }) {
  const mesh = `cv-mesh-${seat}`;
  const top = online ? COURT_L - WORLD.bottom : WORLD.top;
  const width = WORLD.right - WORLD.left;
  return (
    <g data-testid={`cv-court-${seat}`}>
      <defs>
        <pattern id={mesh} width="4" height="3.5" patternUnits="userSpaceOnUse">
          <path class="cv-net__mesh" d="M0 0 L4 3.5 M4 0 L0 3.5" />
        </pattern>
      </defs>
      <rect
        class="cv-sand"
        x={WORLD.left}
        y={top}
        width={width}
        height={WORLD.bottom - top}
        rx="5"
      />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          class="cv-sand__ripple"
          d={`M${8 + i * 16} ${108 + ((i * 29) % 70)} q4 -2 8 0 t8 0`}
        />
      ))}
      <rect class="cv-chalk" x="0" y={NET_Y} width={COURT_W} height={COURT_L - NET_Y} />
      {online && <rect class="cv-chalk" x="0" y="0" width={COURT_W} height={NET_Y} />}
      <g transform={online ? `translate(0 ${(NET_Y - WORLD.top) / 2})` : undefined}>
        <rect
          class="cv-net__band"
          x={WORLD.left}
          y={WORLD.top}
          width={width}
          height={NET_Y - WORLD.top}
        />
        <rect
          class="cv-net__mesh-fill"
          x={WORLD.left + 4}
          y={WORLD.top + 1.4}
          width={width - 8}
          height={NET_Y - WORLD.top - 2.8}
          fill={`url(#${mesh})`}
        />
        <line
          class="cv-net__rope"
          x1={WORLD.left + 2}
          x2={WORLD.right - 2}
          y1={WORLD.top + 1.4}
          y2={WORLD.top + 1.4}
        />
        <line
          class="cv-net__rope"
          x1={WORLD.left + 2}
          x2={WORLD.right - 2}
          y1={NET_Y - 1.4}
          y2={NET_Y - 1.4}
        />
        <circle class="cv-net__post" cx={WORLD.left + 2.4} cy={NET_Y - 3.6} r="2.6" />
        <circle class="cv-net__post" cx={WORLD.right - 2.4} cy={NET_Y - 3.6} r="2.6" />
      </g>
    </g>
  );
}

const wedge = (index: number, radius: number): string => {
  const from = (index * Math.PI) / 3;
  const to = ((index + 1) * Math.PI) / 3;
  const x = (angle: number) => (Math.cos(angle) * radius).toFixed(2);
  const y = (angle: number) => (Math.sin(angle) * radius).toFixed(2);
  return `M0 0 L${x(from)} ${y(from)} A${radius} ${radius} 0 0 1 ${x(to)} ${y(to)} Z`;
};

const WEDGE_FILL = ["#F4F1FA", "#FFD166", "#F4F1FA", "#2EC4B6", "#F4F1FA", "#FF6B57"];

/** A striped beach ball: six wedges, turning with `spin` degrees. */
export function BeachBall({ x, y, r, spin }: { x: number; y: number; r: number; spin: number }) {
  return (
    <g transform={`translate(${x} ${y})`} data-testid="cv-ball-art">
      <g transform={`rotate(${spin})`}>
        {WEDGE_FILL.map((fill, index) => (
          <path key={fill + String(index)} d={wedge(index, r)} fill={fill} />
        ))}
      </g>
      <circle class="cv-ball__rim" r={r} />
      <circle class="cv-ball__cap" r={r * 0.2} />
      <circle class="cv-ball__shine" cx={-r * 0.38} cy={-r * 0.4} r={r * 0.2} />
    </g>
  );
}

export function BallShadow({ x, y, z }: { x: number; y: number; z: number }) {
  const lift = Math.min(1, Math.max(0, z) / 60);
  return (
    <ellipse
      class="cv-shadow"
      cx={x}
      cy={y}
      rx={4.6 - lift * 2}
      ry={2.4 - lift}
      style={{ opacity: 0.4 - lift * 0.26 }}
    />
  );
}

/** A round-shelled crab, facing the net: stalk eyes, two raised pincers, three legs a side. */
export function Crab({
  seat,
  x,
  y,
  running,
  animate,
}: {
  seat: Seat;
  x: number;
  y: number;
  running: boolean;
  animate: boolean;
}) {
  const colour = SEAT_COLOUR[seat];
  const claw = "M-1.7 -3.2 A3.5 3.5 0 1 0 1.7 -3.2 L0 -0.9 Z";
  return (
    <g
      transform={`translate(${x} ${y})`}
      class={`cv-crab${running && animate ? " cv-crab--run" : ""}`}
      data-testid={`cv-crab-${seat}`}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
      data-running={running ? "true" : "false"}
    >
      <ellipse class="cv-shadow" cx="0" cy="5.4" rx="8" ry="2.6" style={{ opacity: 0.32 }} />
      <g class="cv-crab__legs" stroke={SHELL_DARK[seat]}>
        {[-1, 1].map((side) =>
          [-2.6, 0.4, 3.4].map((dy) => (
            <path
              key={`${side}:${dy}`}
              d={`M${side * 5} ${dy} q${side * 4} ${dy < 0 ? -2.4 : 1.6} ${side * 6} ${dy < 0 ? 0.4 : 3}`}
              fill="none"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          )),
        )}
      </g>
      {[-1, 1].map((side) => (
        <g key={side}>
          <path
            d={`M${side * 4} -4 Q${side * 8.6} -4.6 ${side * 8.2} -8`}
            fill="none"
            stroke={SHELL_DARK[seat]}
            stroke-width="2.2"
            stroke-linecap="round"
          />
          <path
            class="cv-claw"
            d={claw}
            transform={`translate(${side * 8.4} -10.6) rotate(${side * 14})`}
            fill={colour}
            stroke={SHELL_DARK[seat]}
          />
        </g>
      ))}
      <ellipse
        class="cv-shell"
        cx="0"
        cy="0"
        rx="7.4"
        ry="6.4"
        fill={colour}
        stroke={SHELL_DARK[seat]}
      />
      <path class="cv-shell__shine" d="M-4.4 -2.6 q2 -2.6 4.6 -2.6" />
      <circle cx="-1.6" cy="1.4" r="0.9" fill={SHELL_DARK[seat]} opacity="0.55" />
      <circle cx="2.2" cy="2.4" r="0.9" fill={SHELL_DARK[seat]} opacity="0.55" />
      {[-1, 1].map((side) => (
        <g key={side}>
          <path
            d={`M${side * 2.2} -5 L${side * 2.8} -8.2`}
            stroke={SHELL_DARK[seat]}
            stroke-width="1"
          />
          <circle cx={side * 2.8} cy="-8.8" r="1.7" class="cv-eye" />
          <circle cx={side * 2.8} cy="-9.2" r="0.8" class="cv-pupil" />
        </g>
      ))}
    </g>
  );
}

/** A ring of sand where the ball came down, plus the rising "+1". */
export function SandPuff({
  x,
  y,
  colour,
  animate,
}: {
  x: number;
  y: number;
  colour: string;
  animate: boolean;
}) {
  return (
    <g data-testid="cv-puff" class={animate ? "cv-puff" : "cv-puff cv-puff--still"}>
      <ellipse class="cv-puff__ring" cx={x} cy={y} rx="7" ry="3.4" />
      <circle class="cv-puff__grain" cx={x - 5} cy={y - 1.6} r="1.2" />
      <circle class="cv-puff__grain" cx={x + 5.4} cy={y - 2.2} r="1" />
      <circle class="cv-puff__grain" cx={x + 1} cy={y - 4.4} r="1.3" />
      <text class="cv-puff__plus" x={x} y={y - 7} text-anchor="middle" style={{ fill: colour }}>
        +1
      </text>
    </g>
  );
}

/** A small marker at the top edge: the ball is over the net, or flown above the picture. */
export function BallMarker({ x, y }: { x: number; y: number }) {
  return (
    <g data-testid="cv-ball-marker" transform={`translate(${x} ${y})`}>
      <path class="cv-marker" d="M0 -2.6 L3.4 2.6 L-3.4 2.6 Z" />
    </g>
  );
}
