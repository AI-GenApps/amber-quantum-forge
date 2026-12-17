import type { Seat } from "@web-games/two-player-core";
import type { HazardView, RunnerView } from "@web-games/two-player-core/games/93-stampede";
import {
  ARROW_INSET,
  arrowX,
  CANVAS,
  DESERT,
  GROUND_Y,
  hazardX,
  RUNNER_X,
  SEAT_COLOUR,
} from "./frame";

/** Teal-to-peach dusk sky, a low sun, a barn and a windmill in lighter orange, and a thick sand strip. */
export function Backdrop({ seat, tick, still }: { seat: Seat; tick: number; still: boolean }) {
  const sky = `stampede-sky-${seat}`;
  const spin = still ? 0 : tick * 0.6;
  return (
    <g data-testid="stampede-backdrop">
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={DESERT.skyTop} />
          <stop offset="1" stop-color={DESERT.skyLow} />
        </linearGradient>
      </defs>
      <rect
        x={-300}
        y={-300}
        width={CANVAS.width + 600}
        height={GROUND_Y + 300}
        fill={`url(#${sky})`}
      />
      <circle cx={282} cy={GROUND_Y - 30} r={34} fill={DESERT.sun} opacity={0.85} />
      <path
        d={`M36 ${GROUND_Y} V${GROUND_Y - 44} L66 ${GROUND_Y - 68} L96 ${GROUND_Y - 44} V${GROUND_Y} Z`}
        fill={DESERT.silhouette}
      />
      <rect x={58} y={GROUND_Y - 30} width={16} height={30} rx={2} fill="#C97F44" />
      <path
        d={`M312 ${GROUND_Y} L324 ${GROUND_Y - 78} L336 ${GROUND_Y} Z`}
        fill={DESERT.silhouette}
      />
      <g
        transform={`translate(324 ${GROUND_Y - 78}) rotate(${spin})`}
        data-testid="stampede-windmill"
      >
        {[0, 90, 180, 270].map((deg) => (
          <rect
            key={deg}
            x={-3}
            y={-30}
            width={6}
            height={30}
            rx={3}
            transform={`rotate(${deg})`}
            fill={DESERT.silhouette}
          />
        ))}
        <circle r={5} fill="#C97F44" />
      </g>
      <rect x={-300} y={GROUND_Y} width={CANVAS.width + 600} height={400} fill={DESERT.sand} />
      <rect x={-300} y={GROUND_Y} width={CANVAS.width + 600} height={6} fill={DESERT.sandLine} />
      {[24, 96, 150, 212, 268, 330].map((x, index) => (
        <ellipse
          key={x}
          cx={x}
          cy={GROUND_Y + 28 + (index % 3) * 22}
          rx={10}
          ry={3}
          fill={DESERT.sandSpeck}
          opacity={0.6}
        />
      ))}
    </g>
  );
}

/** A rounded grey-brown stone with a lighter crack, rolling as it travels. */
export function Boulder({ hazard, r }: { hazard: HazardView; r: number }) {
  const turn = (hazard.x / r) * (180 / Math.PI);
  return (
    <g
      data-testid="stampede-hazard"
      data-kind="boulder"
      data-side={hazard.side}
      transform={`translate(${hazardX(hazard.x)} ${GROUND_Y - r}) rotate(${turn})`}
    >
      <circle r={r} fill={DESERT.boulder} stroke="#5E4E43" stroke-width={2} />
      <path
        d={`M${-r * 0.5} ${-r * 0.4} L${-r * 0.1} ${-r * 0.05} L${-r * 0.35} ${r * 0.4}`}
        fill="none"
        stroke={DESERT.boulderLight}
        stroke-width={2.4}
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx={r * 0.4} cy={-r * 0.35} r={r * 0.16} fill={DESERT.boulderLight} opacity={0.7} />
    </g>
  );
}

/** A small butter-and-brown round animal with long ears, running the way it travels. */
export function Critter({ hazard, r }: { hazard: HazardView; r: number }) {
  const face = hazard.side === "left" ? 1 : -1;
  const hop = Math.abs(Math.sin(hazard.x / 9)) * 4;
  return (
    <g
      data-testid="stampede-hazard"
      data-kind="critter"
      data-side={hazard.side}
      transform={`translate(${hazardX(hazard.x)} ${GROUND_Y - r - hop}) scale(${face} 1)`}
    >
      <ellipse
        cx={-4}
        cy={-r * 0.2}
        rx={r * 0.35}
        ry={r * 1.05}
        transform="rotate(-24)"
        fill={DESERT.critterDark}
      />
      <ellipse
        cx={0}
        cy={0}
        rx={r}
        ry={r * 0.95}
        fill={DESERT.critter}
        stroke={DESERT.critterDark}
        stroke-width={2}
      />
      <circle cx={-r * 0.25} cy={r * 0.1} r={r * 0.3} fill={DESERT.critterDark} opacity={0.5} />
      <circle cx={r * 0.5} cy={-r * 0.15} r={2.4} fill="#2A1E1E" />
      <circle cx={r * 0.95} cy={r * 0.05} r={2.2} fill="#2A1E1E" />
    </g>
  );
}

/** An arrow and a dust puff at a lane edge, 0.6 s before a hazard comes in from that side. */
export function EdgeWarning({ hazard, still }: { hazard: HazardView; still: boolean }) {
  const dir = hazard.side === "left" ? 1 : -1;
  const x = arrowX(hazard.side);
  // eta counts down from 36 steps; the arrow brightens as the hazard nears.
  const urgency = Math.max(0, Math.min(1, 1 - hazard.eta / 80));
  const nudge = still ? 0 : (hazard.eta % 12) * 0.6;
  return (
    <g
      data-testid="stampede-warning"
      data-side={hazard.side}
      data-kind={hazard.kind}
      opacity={0.55 + urgency * 0.45}
    >
      <circle
        cx={x - dir * (ARROW_INSET - 10)}
        cy={GROUND_Y - 8}
        r={9 + urgency * 5}
        fill="#F4F1FA"
        opacity={0.5}
      />
      <circle
        cx={x - dir * (ARROW_INSET - 4)}
        cy={GROUND_Y - 14}
        r={6 + urgency * 4}
        fill="#F4F1FA"
        opacity={0.4}
      />
      <path
        d={`M${x + dir * nudge} ${GROUND_Y - 44} l${dir * 22} 12 l${-dir * 22} 12 l0 -8 l${-dir * 14} 0 l0 -8 l${dir * 14} 0 Z`}
        fill={hazard.kind === "boulder" ? "#FFD166" : "#FF6B57"}
        stroke="#14162B"
        stroke-width={2}
        stroke-linejoin="round"
      />
    </g>
  );
}

export interface RunnerProps {
  seat: Seat;
  runner: RunnerView;
  /** Steps since the last jump began, for the dust ring; null when still. */
  ring: number | null;
}

/** A round-headed figure with a wide hat and a scarf in the seat colour. */
export function Runner({ seat, runner, ring }: RunnerProps) {
  const colour = SEAT_COLOUR[seat];
  const lift = runner.height;
  const squash = runner.airborne
    ? lift < 8
      ? 0.88
      : 1
    : runner.canJump || !runner.alive
      ? 1
      : 0.9;
  const tucked = runner.airborne;
  return (
    <g
      data-testid={`stampede-runner-${seat}`}
      data-alive={runner.alive ? "true" : "false"}
      data-height={Math.round(lift)}
      data-air={runner.airborne ? "true" : "false"}
    >
      <ellipse
        cx={RUNNER_X}
        cy={GROUND_Y + 4}
        rx={18 - lift * 0.1}
        ry={5}
        fill="#000"
        opacity={0.2 - lift * 0.001}
      />
      {ring !== null ? (
        <ellipse
          data-testid="stampede-ring"
          cx={RUNNER_X}
          cy={GROUND_Y + 2}
          rx={14 + ring * 1.6}
          ry={4 + ring * 0.3}
          fill="none"
          stroke="#F4F1FA"
          stroke-width={2}
          opacity={Math.max(0, 0.8 - ring * 0.04)}
        />
      ) : null}
      <g
        transform={
          runner.alive
            ? `translate(${RUNNER_X} ${GROUND_Y - lift}) scale(${squash < 1 ? 1.08 : 1} ${squash})`
            : `translate(${RUNNER_X + 6} ${GROUND_Y - 4}) rotate(-84)`
        }
      >
        <path
          d={tucked ? "M-6 -16 L-10 -6 M6 -16 L10 -6" : "M-6 -18 L-7 0 M6 -18 L7 0"}
          stroke={DESERT.trouser}
          stroke-width={6}
          stroke-linecap="round"
          fill="none"
        />
        <rect x={-11} y={-44} width={22} height={30} rx={9} fill={DESERT.shirt} />
        <path d="M-12 -42 Q0 -34 12 -42 L12 -36 Q0 -28 -12 -36 Z" fill={colour} />
        <path d="M10 -38 Q22 -34 26 -42 Q22 -28 12 -30 Z" fill={colour} />
        <circle cx={0} cy={-56} r={11} fill="#F0CBA1" />
        {runner.alive ? (
          <>
            <circle cx={4} cy={-57} r={1.8} fill="#2A1E1E" />
            <circle cx={-4} cy={-57} r={1.8} fill="#2A1E1E" />
          </>
        ) : (
          <path
            d="M-7 -60 l5 5 m0 -5 l-5 5 M2 -60 l5 5 m0 -5 l-5 5"
            stroke="#2A1E1E"
            stroke-width={1.6}
          />
        )}
        <ellipse cx={0} cy={-64} rx={21} ry={5} fill={DESERT.hat} />
        <rect x={-10} y={-76} width={20} height={13} rx={6} fill={DESERT.hat} />
        <rect x={-10} y={-68} width={20} height={4} fill={colour} />
      </g>
    </g>
  );
}
