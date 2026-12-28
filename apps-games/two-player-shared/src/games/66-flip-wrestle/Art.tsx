import type { Seat } from "@web-games/two-player-core";
import {
  type FlipView,
  MAT_W,
  type WrestlerView,
} from "@web-games/two-player-core/games/66-flip-wrestle";
import {
  drawnLean,
  type Frame,
  hopLift,
  hopTumble,
  PUFF_TICKS,
  recoveredBy,
  SEAT_COLOUR,
  SEAT_DARK,
  SIDE,
  sinceLanding,
  tooTilted,
  windStrength,
} from "./frame";

const THICK = 13;
/** The wrestlers are drawn this much larger than their base art; positions are unchanged. */
const BUILD = 1.25;
const TILES = Array.from({ length: 11 }, (_, i) => (i + 1) * 10);
/** The crowd: rows of small heads on three tiers, the far rows smaller and dimmer. */
const CROWD = [0, 1, 2].flatMap((row) =>
  Array.from({ length: 13 - row }, (_, i) => ({
    x: -4 + row * 5 + i * 11,
    y: -76 + row * 10,
    tone: (i * 3 + row) % 5,
  })),
);
const CROWD_TONES = ["#8a6fb0", "#5f8fb8", "#b56f7d", "#6d9a82", "#b79a62"];
const STREAKS = [-52, -40, -61, -33, -47, -26].map((y, i) => ({
  y,
  x: i * 23,
  len: 9 + (i % 3) * 3,
}));

/**
 * The scene behind the wrestlers: a faint dusk wall, the pastel foam mat on its pillar with a grid
 * of tiles and rounded ends, and the drop beneath it. The mat shrinks from both ends late in a
 * round, so its edges follow `view.mat`.
 */
export function Stage({ frame, mat }: { frame: Frame; mat: FlipView["mat"] }) {
  const left = Math.max(0, mat.left);
  const right = Math.min(MAT_W, mat.right);
  const bottom = frame.top + frame.high;
  return (
    <g data-testid="stage">
      <rect
        x={-SIDE - 1}
        y={frame.top - 1}
        width={MAT_W + SIDE * 2 + 2}
        height={frame.high + 2}
        class="fw-wall"
      />
      <g>
        <path d="M14 -110 L-8 2 L58 2 Z" class="fw-spot" />
        <path d="M106 -110 L62 2 L128 2 Z" class="fw-spot" />
        {CROWD.map((head) => (
          <g key={`${head.x}-${head.y}`} transform={`translate(${head.x} ${head.y})`}>
            <path d="M-4.6 9 Q-4.6 3 0 3 Q4.6 3 4.6 9 Z" fill={CROWD_TONES[head.tone]} />
            <circle r="3" fill="#d9b48f" />
            <path d="M-3 -0.4 A3 3 0 0 1 3 -0.4 Z" fill="#3a2a52" />
          </g>
        ))}
        {[-47, -37, -27].map((y) => (
          <rect
            key={y}
            x={-SIDE}
            y={y - 20}
            width={MAT_W + SIDE * 2}
            height="1.6"
            class="fw-tier"
          />
        ))}
        <path d="M-10 -88 Q60 -70 130 -88" class="fw-string" />
        {[6, 26, 46, 74, 94, 114].map((x, i) => (
          <circle
            key={x}
            cx={x}
            cy={-81 + Math.abs(x - 60) * -0.11 + 2}
            r="2.2"
            class={i % 2 ? "fw-lamp fw-lamp--b" : "fw-lamp"}
          />
        ))}
      </g>
      <rect x={-SIDE - 1} y="4" width={MAT_W + SIDE * 2 + 2} height={bottom - 3} class="fw-abyss" />
      {[18, 34, 50].map((dy) => (
        <line
          key={dy}
          x1={-SIDE}
          y1={THICK + dy}
          x2={MAT_W + SIDE}
          y2={THICK + dy}
          class="fw-abyss__line"
        />
      ))}
      {left > 0 ? (
        <rect x="0" y="0" width={left} height={THICK} rx="3" class="fw-mat--gone" />
      ) : null}
      {right < MAT_W ? (
        <rect x={right} y="0" width={MAT_W - right} height={THICK} rx="3" class="fw-mat--gone" />
      ) : null}
      <rect
        x={left}
        y="0"
        width={Math.max(0, right - left)}
        height={THICK}
        rx="3.5"
        class="fw-mat"
        data-testid="mat"
        data-left={left.toFixed(1)}
        data-right={right.toFixed(1)}
      />
      <rect
        x={left + 1.5}
        y="1.2"
        width={Math.max(0, right - left - 3)}
        height="3"
        rx="1.5"
        class="fw-mat__shine"
      />
      {TILES.filter((x) => x > left + 2 && x < right - 2).map((x) => (
        <line key={x} x1={x} y1="2" x2={x} y2={THICK - 1} class="fw-mat__seam" />
      ))}
      <rect x={Math.max(left + 18, 18)} y={THICK} width="9" height="60" class="fw-pillar" />
      <rect
        x={Math.min(right - 27, MAT_W - 27)}
        y={THICK}
        width="9"
        height="60"
        class="fw-pillar"
      />
      <rect
        x={left}
        y={THICK - 4}
        width={Math.max(0, right - left)}
        height="4"
        class="fw-mat__skirt"
      />
      <ellipse cx={(left + right) / 2} cy="1.6" rx="13" ry="1.5" class="fw-mat__ring" />
      <rect x={left} y="-1.4" width="5" height="1.4" class="fw-edge" />
      <rect x={right - 5} y="-1.4" width="5" height="1.4" class="fw-edge" />
    </g>
  );
}

/** Streaks that drift along the mat with the wind; still when motion is reduced. */
export function WindStreaks({
  wind,
  tick,
  drift,
}: {
  wind: FlipView["wind"];
  tick: number;
  drift: boolean;
}) {
  const strength = windStrength(wind.level);
  if (strength === 0) return null;
  const shift = drift ? (tick * wind.dir * (strength === 2 ? 0.9 : 0.4)) % MAT_W : 0;
  return (
    <g class="fw-streaks" data-testid="wind-streaks">
      {STREAKS.slice(0, strength === 2 ? 6 : 3).map((streak, i) => {
        const x = ((((streak.x + shift) % MAT_W) + MAT_W) % MAT_W) - SIDE / 2;
        return (
          <line key={i} x1={x} y1={streak.y} x2={x + streak.len} y2={streak.y} class="fw-streak" />
        );
      })}
    </g>
  );
}

/** A little ring of dust at the feet right after a landing. */
function Puff({ age }: { age: number }) {
  const t = age / PUFF_TICKS;
  return (
    <g class="fw-puff" data-testid="puff" opacity={(1 - t).toFixed(2)}>
      <circle cx={-4 - t * 7} cy={-1.5 - t * 2} r={1.6 + t * 2} />
      <circle cx={4 + t * 7} cy={-1.5 - t * 2} r={1.6 + t * 2} />
      <circle cx="0" cy={-2 - t * 4} r={1.2 + t * 1.6} />
    </g>
  );
}

/**
 * A wrestler: a round head with a band, a two-tone body, short limbs. It stands at `x` on the
 * ground line facing right (`facing` 1) or left (-1), leaning by `lean` degrees about its feet
 * (positive is away from the rival), with a spring wobble that grows with the lean. A hop lifts
 * it and tumbles it once; a downed wrestler lies flat, on its head or below the mat.
 */
export function Figure({
  w,
  tone,
  facing,
  tick,
  motion,
  testId,
}: {
  w: WrestlerView;
  tone: Seat;
  facing: 1 | -1;
  tick: number;
  motion: boolean;
  testId: string;
}) {
  const lean = drawnLean(w.lean);
  const wobble =
    motion && w.down === null ? Math.sin(tick * 0.35) * (Math.min(Math.abs(lean), 70) / 14) : 0;
  const lift = w.down === "drop" ? -22 : hopLift(w.hop, motion ? 12 : 5);
  const tumble = motion && w.hop > 0 ? hopTumble(w.hop) : 0;
  const pose = w.down === "head" ? 180 - lean / 3 : -(lean + wobble);
  const landed = sinceLanding(w.hop, w.recover);
  const colour = SEAT_COLOUR[tone];
  const dark = SEAT_DARK[tone];
  return (
    <g
      transform={`translate(${w.x.toFixed(2)} ${(-lift).toFixed(2)})`}
      data-testid={testId}
      data-x={w.x.toFixed(2)}
      data-lean={w.lean.toFixed(1)}
      data-hop={w.hop}
      data-recover={w.recover}
      data-down={w.down ?? ""}
    >
      <ellipse cx="0" cy={lift + 0.4} rx="9" ry="1.8" class="fw-shadow" />
      {landed !== null && motion ? <Puff age={landed} /> : null}
      {tooTilted(w.lean) && w.down === null ? (
        <text x="0" y="-54" text-anchor="middle" class="fw-warn" data-testid={`${testId}-warn`}>
          !
        </text>
      ) : null}
      <g transform={`scale(${facing * BUILD} ${BUILD}) rotate(${pose.toFixed(2)})`}>
        <g transform={tumble ? `rotate(${tumble.toFixed(1)} 0 -15)` : undefined}>
          <line x1="-2.2" y1="0" x2="-1.6" y2="-10" class="fw-limb" style={{ stroke: dark }} />
          <line x1="2.4" y1="0" x2="1.8" y2="-10" class="fw-limb" style={{ stroke: dark }} />
          <line
            x1="-3"
            y1="-20"
            x2="-7.5"
            y2="-14"
            class="fw-limb fw-limb--arm"
            style={{ stroke: colour }}
          />
          <ellipse cx="-2.8" cy="-0.6" rx="3.4" ry="1.9" class="fw-boot" />
          <ellipse cx="3.4" cy="-0.6" rx="3.4" ry="1.9" class="fw-boot" />
          <circle cx="-7.8" cy="-13.6" r="2.3" class="fw-hand" />
          <rect
            x="-5.4"
            y="-26"
            width="10.8"
            height="17"
            rx="5"
            class="fw-torso"
            style={{ fill: colour }}
          />
          <rect
            x="-5.4"
            y="-14.2"
            width="10.8"
            height="5.6"
            rx="2.4"
            class="fw-trunks"
            style={{ fill: dark }}
          />
          <rect x="-3.4" y="-24.6" width="2.6" height="7.5" rx="1.3" class="fw-torso__shine" />
          <line
            x1="3"
            y1="-21"
            x2="10"
            y2="-18.4"
            class="fw-limb fw-limb--arm"
            style={{ stroke: colour }}
          />
          <rect x="-5.4" y="-15.6" width="10.8" height="2" class="fw-belt" />
          <circle cx="1.4" cy="-19.8" r="2.1" class="fw-badge" />
          <circle cx="10.4" cy="-18.3" r="2.5" class="fw-hand" />
          <circle cx="1" cy="-31" r="5.4" class="fw-head" />
          <path d="M-4.4 -32.6 A5.4 5.4 0 0 1 6.4 -32.6 Z" class="fw-band" style={{ fill: dark }} />
          <circle cx="3.4" cy="-30.6" r="0.9" class="fw-eye" />
          <path d="M2 -33 L5.4 -32.2" class="fw-brow" />
          <path d="M2.6 -27.8 Q4.2 -27 5.4 -28.2" class="fw-brow" />
          <circle cx="-1.8" cy="-30.4" r="1.7" class="fw-guard" style={{ fill: colour }} />
        </g>
      </g>
    </g>
  );
}

/** The hop ring on the front of the mat by the feet: it fills as the landing recovery passes, green when a tap will hop. */
export function HopRing({ x, w }: { x: number; w: WrestlerView }) {
  const progress = w.hop > 0 ? 0 : recoveredBy(w.recover);
  const ready = w.free;
  return (
    <g
      data-testid="hop-ring"
      data-progress={progress.toFixed(2)}
      data-ready={ready ? "true" : "false"}
    >
      <ellipse cx={x} cy="6.6" rx="11" ry="3" class="fw-ring" />
      <ellipse
        cx={x}
        cy="6.6"
        rx="11"
        ry="3"
        pathLength="100"
        class={ready ? "fw-ring--fill fw-ring--ready" : "fw-ring--fill"}
        stroke-dasharray={`${(progress * 100).toFixed(1)} 100`}
      />
    </g>
  );
}
