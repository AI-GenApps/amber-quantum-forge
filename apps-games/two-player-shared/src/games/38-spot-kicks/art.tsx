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

const CROWD = ["#FF6B57", "#4F9DFF", "#FFD166", "#7FE3CB", "#B9A6F7"] as const;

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
      <rect y={goal.y - 46} width={width} height={46} fill="#2B2F55" />
      {Array.from({ length: Math.ceil(width / 14) * 3 }, (_, i) => {
        const perRow = Math.ceil(width / 14);
        const row = Math.floor(i / perRow);
        const x = (i % perRow) * 14 + (row % 2 === 0 ? 4 : 11);
        const y = goal.y - 38 + row * 13;
        return (
          <g key={i} opacity={0.75}>
            <rect x={x - 5} y={y + 2} width={10} height={9} rx={4} fill={CROWD[(i * 7) % 5]} />
            <circle cx={x} cy={y} r={3.6} fill={SPOT.skin} />
          </g>
        );
      })}
      <rect y={goal.y - 4} width={width} height={4} fill={SPOT.line} opacity={0.6} />
      <path
        d={`M ${spot.x - 58} ${spot.y + 34} a 58 30 0 0 0 116 0`}
        fill="none"
        stroke={SPOT.line}
        stroke-width={2}
        opacity={0.8}
      />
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
      <path
        d={`M 0 ${-r * 0.42} L ${r * 0.4} ${-r * 0.13} L ${r * 0.25} ${r * 0.34} L ${-r * 0.25} ${r * 0.34} L ${-r * 0.4} ${-r * 0.13} Z`}
        fill={PALETTE.ink}
      />
      {[0, 72, 144, 216, 288].map((deg) => (
        <path
          key={deg}
          transform={`rotate(${deg})`}
          d={`M 0 ${-r * 0.42} V ${-r * 0.95}`}
          stroke={PALETTE.ink}
          stroke-width={1.2}
        />
      ))}
    </g>
  );
}

export interface FigureProps {
  colour: string;
  /** Arms out wide for a keeper mid-dive. */
  arms: "down" | "wide";
}

/** A player with hair, a shirt in the seat colour, shorts, socks and boots; a keeper wears gloves. */
export function Figure({ colour, arms }: FigureProps) {
  const wide = arms === "wide";
  return (
    <g transform="scale(1.35)">
      <ellipse cy={15} rx={13} ry={3} fill={PALETTE.ink} opacity={0.25} />
      {[-5.5, 5.5].map((x) => (
        <g key={x}>
          <rect x={x - 2.5} y={3} width={5} height={10} fill={SPOT.skin} />
          <rect x={x - 2.5} y={8} width={5} height={5} fill={colour} />
          <ellipse cx={x} cy={14} rx={4} ry={2.4} fill={PALETTE.ink} />
        </g>
      ))}
      {[-1, 1].map((side) => (
        <g key={side}>
          <path
            d={wide ? `M ${side * 7} -10 L ${side * 19} -13` : `M ${side * 8} -10 L ${side * 12} 1`}
            stroke={colour}
            stroke-width={5.5}
            stroke-linecap="round"
          />
          <circle
            cx={side * (wide ? 21 : 12.5)}
            cy={wide ? -13.5 : 3}
            r={wide ? 4 : 2.6}
            fill={wide ? SPOT.patch : SPOT.skin}
            stroke={PALETTE.ink}
          />
        </g>
      ))}
      <rect x={-8} y={-14} width={16} height={17} rx={5} fill={colour} stroke={PALETTE.ink} />
      <rect x={-8} y={0} width={16} height={6} rx={2} fill={SPOT.frame} stroke={PALETTE.ink} />
      <rect x={-1} y={-11} width={2} height={11} fill={SPOT.frame} opacity={0.7} />
      <circle cy={-21} r={7} fill={SPOT.skin} stroke={PALETTE.ink} stroke-width={1.2} />
      <path d="M -7 -21 Q -8 -30 0 -29 Q 8 -30 7 -21 Q 3 -26 -7 -21 Z" fill={PALETTE.ink} />
      <circle cx={-2.5} cy={-20} r={1} fill={PALETTE.ink} />
      <circle cx={2.5} cy={-20} r={1} fill={PALETTE.ink} />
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
