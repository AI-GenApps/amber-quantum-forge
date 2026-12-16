import type { Seat } from "@web-games/two-player-core";
import {
  type Cheese,
  MOUSE_RADIUS,
  PAW_RADIUS,
  PAW_REACH,
  type PawView,
  YARD_H,
  YARD_W,
} from "@web-games/two-player-core/games/80-cheese-dash";
import { SEAT_BELLY, SEAT_COLOUR, YARD } from "./frame";

/** Floor lines every 40 units, a lighter patch in the middle and a cream border. */
export function YardFloor() {
  const lines: number[] = [];
  for (let at = 40; at < YARD_W; at += 40) lines.push(at);
  const rows: number[] = [];
  for (let at = 40; at < YARD_H; at += 40) rows.push(at);
  return (
    <g data-testid="cheese-yard">
      <rect x={-400} y={-400} width={YARD_W + 800} height={YARD_H + 800} fill={YARD.floor} />
      <rect x={0} y={0} width={YARD_W} height={YARD_H} fill={YARD.floor} />
      <ellipse
        cx={YARD_W / 2}
        cy={YARD_H / 2}
        rx={150}
        ry={190}
        fill={YARD.floorLight}
        opacity={0.35}
      />
      {lines.map((x) => (
        <line key={`c${x}`} x1={x} x2={x} y1={0} y2={YARD_H} stroke={YARD.grid} opacity={0.14} />
      ))}
      {rows.map((y) => (
        <line key={`r${y}`} x1={0} x2={YARD_W} y1={y} y2={y} stroke={YARD.grid} opacity={0.14} />
      ))}
      <rect
        x={3}
        y={3}
        width={YARD_W - 6}
        height={YARD_H - 6}
        rx={14}
        fill="none"
        stroke={YARD.border}
        stroke-width={6}
      />
    </g>
  );
}

/** A butter wedge with three holes. */
export function CheeseWedge({ at, still }: { at: Cheese; still: boolean }) {
  return (
    <g data-testid="cheese-wedge" transform={`translate(${at.x} ${at.y})`}>
      <g class={still ? undefined : "cd-cheese"}>
        <ellipse cx={0} cy={13} rx={22} ry={5} fill="#000" opacity={0.18} />
        <path
          d="M-21 11 L-21 -1 Q-21 -4 -17 -5 L17 -13 Q21 -14 21 -10 L21 11 Q21 13 18 13 L-18 13 Q-21 13 -21 11 Z"
          fill={YARD.cheese}
          stroke={YARD.cheeseDark}
          stroke-width={2.5}
          stroke-linejoin="round"
        />
        <path d="M-21 -1 L21 -10" stroke={YARD.cheeseDark} stroke-width={1.5} opacity={0.5} />
        <circle cx={-9} cy={5} r={3.6} fill={YARD.cheeseDark} />
        <circle cx={6} cy={2} r={2.6} fill={YARD.cheeseDark} />
        <circle cx={13} cy={8} r={3} fill={YARD.cheeseDark} />
      </g>
    </g>
  );
}

const STAR =
  "M0 -6 L1.8 -1.8 L6 -1.5 L2.8 1.3 L3.8 5.5 L0 3.2 L-3.8 5.5 L-2.8 1.3 L-6 -1.5 L-1.8 -1.8 Z";

/** Little stars circling a dazed mouse's head. */
function Stars({ turn }: { turn: number }) {
  return (
    <g data-testid="cheese-stars" transform={`rotate(${turn})`}>
      {[0, 120, 240].map((deg) => (
        <path
          key={deg}
          d={STAR}
          transform={`rotate(${deg}) translate(0 -24)`}
          fill={YARD.cheese}
          stroke={YARD.cheeseDark}
          stroke-width={1}
        />
      ))}
    </g>
  );
}

export interface MouseProps {
  seat: Seat;
  x: number;
  y: number;
  heading: number;
  pressed: boolean;
  dazed: number;
  tick: number;
  still: boolean;
  mine: boolean;
}

/** A round mouse with big ears, a pointed snout and a curly tail, facing along its heading. */
export function MouseBody({ seat, x, y, heading, pressed, dazed, tick, still, mine }: MouseProps) {
  const colour = SEAT_COLOUR[seat];
  const belly = SEAT_BELLY[seat];
  const r = MOUSE_RADIUS;
  const stunned = dazed > 0;
  return (
    <g
      data-testid={`cheese-mouse-${seat}`}
      data-heading={Math.round(heading)}
      data-dazed={stunned ? "true" : "false"}
      transform={`translate(${x} ${y})`}
    >
      {mine && !stunned && !pressed ? (
        <line
          x1={r + 6}
          x2={r + 70}
          y1={0}
          y2={0}
          transform={`rotate(${heading})`}
          stroke={YARD.border}
          stroke-width={2}
          stroke-dasharray="3 7"
          opacity={0.6}
        />
      ) : null}
      <g transform={`rotate(${heading})`}>
        <path
          d={`M${-r + 1} 0 q-9 -7 -14 1 t-9 -5 t-6 3`}
          fill="none"
          stroke={belly}
          stroke-width={2.2}
          stroke-linecap="round"
        />
        <ellipse cx={0} cy={0} rx={r + 1} ry={r - 2} fill={colour} />
        <ellipse cx={-1} cy={0} rx={r - 5} ry={r - 8} fill={belly} opacity={0.8} />
        <path d={`M${r - 3} -6 L${r + 8} 0 L${r - 3} 6 Z`} fill={colour} />
        <circle cx={r + 7} cy={0} r={2.4} fill="#2A1E1E" />
        <circle cx={-2} cy={-r + 3} r={6} fill={colour} />
        <circle cx={-2} cy={-r + 3} r={3.4} fill={belly} />
        <circle cx={-2} cy={r - 3} r={6} fill={colour} />
        <circle cx={-2} cy={r - 3} r={3.4} fill={belly} />
        <circle cx={r - 6} cy={-4} r={1.8} fill="#2A1E1E" />
        <circle cx={r - 6} cy={4} r={1.8} fill="#2A1E1E" />
      </g>
      {pressed && !stunned && !still ? (
        <g data-testid={`cheese-dust-${seat}`} opacity={0.5}>
          <circle
            cx={-Math.cos((heading * Math.PI) / 180) * 22}
            cy={-Math.sin((heading * Math.PI) / 180) * 22}
            r={4 + (tick % 8) * 0.5}
            fill={YARD.border}
          />
        </g>
      ) : null}
      {stunned ? <Stars turn={still ? 0 : tick * 6} /> : null}
    </g>
  );
}

/** The floor strip, a faint red flash, that warns where a paw will land. */
export function PawStrip({ paw, still }: { paw: PawView; still: boolean }) {
  const reach = PAW_REACH + PAW_RADIUS;
  const x = paw.side === "left" ? 0 : YARD_W - reach;
  const pulse = still ? 0.3 : 0.2 + 0.2 * Math.abs(Math.sin(paw.age * 0.25));
  return (
    <rect
      data-testid="cheese-paw-strip"
      data-paw={paw.id}
      x={x}
      y={paw.y - PAW_RADIUS - MOUSE_RADIUS}
      width={reach}
      height={(PAW_RADIUS + MOUSE_RADIUS) * 2}
      fill={YARD.strip}
      opacity={pulse}
    />
  );
}

/** A soft grey arm from the wall to a round head with three toe bumps on the tip. */
export function PawArm({ paw }: { paw: PawView }) {
  if (paw.head === null) return null;
  const dir = paw.side === "left" ? 1 : -1;
  const wall = paw.side === "left" ? 0 : YARD_W;
  const tip = paw.head.x;
  const x0 = Math.min(wall - dir * 30, tip);
  const x1 = Math.max(wall - dir * 30, tip);
  return (
    <g data-testid="cheese-paw" data-paw={paw.id} data-phase={paw.phase}>
      <rect
        x={x0}
        y={paw.y - 26}
        width={x1 - x0}
        height={52}
        rx={20}
        fill={YARD.paw}
        stroke={YARD.pawDark}
        stroke-width={3}
      />
      <circle
        cx={tip}
        cy={paw.y}
        r={PAW_RADIUS}
        fill={YARD.paw}
        stroke={YARD.pawDark}
        stroke-width={3}
      />
      <ellipse cx={tip - dir * 4} cy={paw.y} rx={17} ry={14} fill={YARD.pawDark} opacity={0.55} />
      {[-20, 0, 20].map((dy) => (
        <circle
          key={dy}
          cx={tip + dir * 24}
          cy={paw.y + dy}
          r={9}
          fill={YARD.pawDark}
          opacity={0.7}
        />
      ))}
    </g>
  );
}
