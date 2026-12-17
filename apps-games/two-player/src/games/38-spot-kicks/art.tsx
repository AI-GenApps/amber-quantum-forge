import { PALETTE } from "../../theme";
import type { PitchLayout } from "./geometry";

export const SPOT = {
  seat: { p1: PALETTE.coral, p2: "#4F9DFF" },
  grass: "#2C7A4B",
  grassLight: "#348A56",
  line: "#E9F2E3",
  frame: "#F4F1FA",
  net: "#BFD3C6",
  mouth: "#173B31",
  ball: "#F6E9C8",
  patch: "#FFD166",
  skin: "#F6E9C8",
  goal: "#52D6A0",
  saved: "#FF6B57",
  miss: "#8C90B5",
} as const;

/** Flat green pitch with lighter stripes, the penalty box and the spot. */
export function Pitch({ layout }: { layout: PitchLayout }) {
  const { width, height, goal, spot } = layout;
  const stripe = 38;
  return (
    <g data-testid="spot-pitch">
      <rect width={width} height={height} fill={SPOT.grass} />
      {Array.from({ length: Math.ceil(height / stripe) }, (_, i) =>
        i % 2 === 0 ? (
          <rect key={i} y={i * stripe} width={width} height={stripe} fill={SPOT.grassLight} />
        ) : null,
      )}
      <rect
        x={goal.x - 22}
        y={goal.y + goal.h}
        width={goal.w + 44}
        height={spot.y - goal.y - goal.h + 34}
        fill="none"
        stroke={SPOT.line}
        stroke-width={2}
        opacity={0.8}
      />
      <circle cx={spot.x} cy={spot.y} r={3} fill={SPOT.line} />
    </g>
  );
}

export interface GoalProps {
  layout: PitchLayout;
  /** Zone being aimed or locked, drawn as a coloured third. */
  highlight: "L" | "C" | "R" | null;
  colour: string;
  locked: boolean;
}

const THIRDS = ["L", "C", "R"] as const;

/** A rounded white frame, a dark mouth and a soft net grid; one third lights up for a pick. */
export function Goal({ layout, highlight, colour, locked }: GoalProps) {
  const { goal } = layout;
  return (
    <g data-testid="spot-goal">
      <rect x={goal.x} y={goal.y} width={goal.w} height={goal.h} rx={8} fill={SPOT.mouth} />
      {Array.from({ length: 9 }, (_, i) => (
        <line
          key={`v${i}`}
          x1={goal.x + (goal.w / 9) * (i + 1)}
          x2={goal.x + (goal.w / 9) * (i + 1)}
          y1={goal.y}
          y2={goal.y + goal.h}
          stroke={SPOT.net}
          stroke-width={0.8}
          opacity={0.35}
        />
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <line
          key={`h${i}`}
          x1={goal.x}
          x2={goal.x + goal.w}
          y1={goal.y + (goal.h / 5) * (i + 1)}
          y2={goal.y + (goal.h / 5) * (i + 1)}
          stroke={SPOT.net}
          stroke-width={0.8}
          opacity={0.35}
        />
      ))}
      {THIRDS.map((zone, i) => (
        <rect
          key={zone}
          data-testid={`goal-zone-${zone}`}
          data-lit={highlight === zone ? (locked ? "locked" : "aim") : "off"}
          x={goal.x + (goal.w / 3) * i + 2}
          y={goal.y + 2}
          width={goal.w / 3 - 4}
          height={goal.h - 4}
          rx={6}
          fill={colour}
          opacity={highlight === zone ? (locked ? 0.45 : 0.28) : 0}
        />
      ))}
      <rect
        x={goal.x}
        y={goal.y}
        width={goal.w}
        height={goal.h}
        rx={8}
        fill="none"
        stroke={SPOT.frame}
        stroke-width={6}
      />
    </g>
  );
}

/** A cream ball with butter patches. */
export function Ball({ r = 11 }: { r?: number }) {
  return (
    <g>
      <circle r={r} fill={SPOT.ball} stroke={PALETTE.ink} stroke-width={1.2} />
      <circle cx={0} cy={0} r={r * 0.32} fill={SPOT.patch} />
      <circle cx={r * 0.62} cy={-r * 0.3} r={r * 0.2} fill={SPOT.patch} />
      <circle cx={-r * 0.55} cy={r * 0.4} r={r * 0.2} fill={SPOT.patch} />
    </g>
  );
}

export interface FigureProps {
  colour: string;
  /** Arms out wide for a keeper mid-dive. */
  arms: "down" | "wide";
}

/** A simple round-headed player: head, rounded body, two feet. */
export function Figure({ colour, arms }: FigureProps) {
  return (
    <g>
      <rect x={-8} y={4} width={5} height={10} rx={2.5} fill={PALETTE.ink} />
      <rect x={3} y={4} width={5} height={10} rx={2.5} fill={PALETTE.ink} />
      {arms === "wide" ? (
        <rect x={-20} y={-12} width={40} height={6} rx={3} fill={colour} stroke={PALETTE.ink} />
      ) : null}
      <rect x={-9} y={-14} width={18} height={22} rx={8} fill={colour} stroke={PALETTE.ink} />
      <circle cy={-22} r={8} fill={SPOT.skin} stroke={PALETTE.ink} stroke-width={1.2} />
    </g>
  );
}

/** A cross where the shot was saved. */
export function SaveCross({ x, y }: { x: number; y: number }) {
  return (
    <g data-testid="spot-cross" transform={`translate(${x} ${y})`}>
      <path
        d="M-13 -13L13 13M13 -13L-13 13"
        stroke={PALETTE.ink}
        stroke-width={8}
        stroke-linecap="round"
      />
      <path
        d="M-13 -13L13 13M13 -13L-13 13"
        stroke={SPOT.saved}
        stroke-width={4.5}
        stroke-linecap="round"
      />
    </g>
  );
}

/** A spark burst where the ball hit the net. */
export function GoalBurst({ x, y, age }: { x: number; y: number; age: number }) {
  const t = Math.min(1, age / 36);
  return (
    <g data-testid="spot-burst" opacity={1 - t}>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        const d = 8 + t * 36;
        return (
          <circle
            key={a}
            cx={x + Math.cos(a) * d}
            cy={y + Math.sin(a) * d}
            r={3.4 * (1 - t) + 1}
            fill={i % 2 === 0 ? SPOT.patch : SPOT.goal}
          />
        );
      })}
    </g>
  );
}
