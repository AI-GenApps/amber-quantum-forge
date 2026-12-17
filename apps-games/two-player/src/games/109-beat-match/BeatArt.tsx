import type { Seat } from "@web-games/two-player-core";
import type { Lane } from "@web-games/two-player-core/games/109-beat-match";
import { equaliser, type PadTone, type Stage } from "./stage";

/** The stage floor: deep indigo, soft diagonal stripes, speaker stacks at the edges and equaliser bars behind the lanes. */
export function Backdrop({
  seat,
  stage,
  points,
  tick,
  still,
}: {
  seat: Seat;
  stage: Stage;
  points: number;
  tick: number;
  still: boolean;
}) {
  const bars = equaliser(points, tick, still);
  const span = stage.width - 56;
  const bar = span / bars.length;
  const floor = stage.padTop - 8;
  return (
    <g>
      <defs>
        <pattern
          id={`bm-stripes-${seat}`}
          width="26"
          height="26"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <rect width="26" height="13" fill="#ffffff" opacity="0.035" />
        </pattern>
        <linearGradient id={`bm-tail-${seat}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffffff" stop-opacity="0" />
          <stop offset="1" stop-color="#ffffff" stop-opacity="0.5" />
        </linearGradient>
      </defs>
      <rect width={stage.width} height={stage.height} fill="#1b1d46" />
      <rect width={stage.width} height={stage.height} fill={`url(#bm-stripes-${seat})`} />
      <g class="bm-eq" data-testid={`beat-eq-${seat}`}>
        {bars.map((level, i) => {
          const h = level * (floor - stage.startY);
          return (
            <rect key={i} x={28 + i * bar + 3} y={floor - h} width={bar - 6} height={h} rx="4" />
          );
        })}
      </g>
      <Speaker x={4} y={stage.startY + 8} />
      <Speaker x={stage.width - 28} y={stage.startY + 8} />
    </g>
  );
}

/** A speaker stack: a tall cabinet with a big and a small round cone. */
function Speaker({ x, y }: { x: number; y: number }) {
  return (
    <g class="bm-speaker" transform={`translate(${x} ${y})`}>
      <rect width="24" height="64" rx="6" />
      <circle cx="12" cy="20" r="8" />
      <circle cx="12" cy="46" r="6" />
      <circle cx="12" cy="20" r="3" class="bm-cone" />
      <circle cx="12" cy="46" r="2.4" class="bm-cone" />
    </g>
  );
}

/**
 * A small capsule-bodied dancer with a headphone band in the seat colour. It sways with the beat
 * (still when motion is reduced) and grows with each Perfect in a row.
 */
export function Dancer({
  seat,
  x,
  y,
  streak,
  tick,
  still,
  happy,
}: {
  seat: Seat;
  x: number;
  y: number;
  streak: number;
  tick: number;
  still: boolean;
  happy: boolean;
}) {
  const grow = 1 + Math.min(streak, 8) * 0.05;
  const phase = still ? 0 : Math.sin(tick * 0.2);
  const arm = (streak >= 3 ? 40 : 18) * phase;
  return (
    <g
      class={`bm-dancer bm-dancer--${seat}`}
      data-testid={`beat-dancer-${seat}`}
      data-streak={streak}
      data-scale={grow.toFixed(2)}
      transform={`translate(${x} ${y + (still ? 0 : phase * 2)}) scale(${grow})`}
    >
      <ellipse class="bm-shadow" cx="0" cy="34" rx="22" ry="5" />
      <path class="bm-limb" d="M-6,16 L-10,32 M6,16 L10,32" />
      <path
        class="bm-limb"
        d={`M-12,-6 L${-26 - arm * 0.2},${6 - arm * 0.5} M12,-6 L${26 + arm * 0.2},${6 + arm * 0.5}`}
      />
      <rect class="bm-body" x="-13" y="-14" width="26" height="36" rx="13" />
      <circle class="bm-head" cx="0" cy="-26" r="12" />
      <path class="bm-band" d="M-13,-27 A13,13 0 0 1 13,-27" />
      <rect class="bm-cup" x="-16" y="-31" width="6" height="11" rx="3" />
      <rect class="bm-cup" x="10" y="-31" width="6" height="11" rx="3" />
      <circle class="bm-eye" cx="-4" cy="-26" r="1.5" />
      <circle class="bm-eye" cx="4" cy="-26" r="1.5" />
      <path class="bm-mouth" d={happy ? "M-4,-21 Q0,-17 4,-21" : "M-3,-20 L3,-20"} />
    </g>
  );
}

const TONE_RIM: Readonly<Record<PadTone, string>> = {
  idle: "#8ff0e4",
  perfect: "#ffd166",
  good: "#b6f2ea",
  bad: "#ff6b57",
  locked: "#5a5f8f",
};

/** A big rounded-square pad in muted teal with a lit rim; the rim and glow change with the judgement. */
export function Pad({
  seat,
  lane,
  stage,
  tone,
}: {
  seat: Seat;
  lane: Lane;
  stage: Stage;
  tone: PadTone;
}) {
  const size = stage.padSize;
  const cx = stage.laneX[lane];
  const lit = tone === "perfect" || tone === "good";
  return (
    <g
      class={`bm-pad bm-pad--${tone}`}
      data-testid={`beat-pad-${seat}-${lane}`}
      data-tone={tone}
      transform={`translate(${cx - size / 2} ${stage.padTop})`}
    >
      <rect class="bm-pad__shadow" x="0" y="6" width={size} height={size} rx="26" />
      <rect
        class="bm-pad__face"
        width={size}
        height={size}
        rx="26"
        style={{ fill: tone === "bad" ? "#6b3d4d" : tone === "locked" ? "#3a3f66" : "#2c7f86" }}
      />
      <rect
        class="bm-pad__rim"
        x="3"
        y="3"
        width={size - 6}
        height={size - 6}
        rx="23"
        style={{ stroke: TONE_RIM[tone], strokeWidth: lit ? 6 : 4 }}
      />
      <path
        class="bm-pad__mark"
        d={
          lane === 0
            ? `M${size * 0.58},${size * 0.34} L${size * 0.38},${size * 0.5} L${size * 0.58},${size * 0.66}`
            : `M${size * 0.42},${size * 0.34} L${size * 0.62},${size * 0.5} L${size * 0.42},${size * 0.66}`
        }
      />
      {tone === "locked" ? (
        <path
          class="bm-pad__cross"
          d={`M${size * 0.34},${size * 0.34} L${size * 0.66},${size * 0.66} M${size * 0.66},${size * 0.34} L${size * 0.34},${size * 0.66}`}
        />
      ) : null}
    </g>
  );
}

/** A note: a diamond in the seat colour with a short glow tail pointing back to where it came from. */
export function Note({
  seat,
  id,
  lane,
  eta,
  x,
  y,
}: {
  seat: Seat;
  id: number;
  lane: Lane;
  eta: number;
  x: number;
  y: number;
}) {
  return (
    <g
      class={`bm-note bm-note--${seat}`}
      data-testid={`beat-note-${seat}-${id}`}
      data-lane={lane}
      data-eta={eta}
      transform={`translate(${x} ${y})`}
    >
      <rect class="bm-note__tail" x="-9" y="-46" width="18" height="40" rx="9" />
      <path class="bm-note__gem" d="M0,-20 L22,0 L0,20 L-22,0 Z" />
      <path class="bm-note__shine" d="M0,-12 L10,0 L0,4 L-10,0 Z" />
    </g>
  );
}
