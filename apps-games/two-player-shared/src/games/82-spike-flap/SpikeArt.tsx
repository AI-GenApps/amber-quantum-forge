import type { Seat } from "@web-games/two-player-core";
import { BIRD_RADIUS, BIRD_X, SKY_HEIGHT } from "@web-games/two-player-core/games/82-spike-flap";
import { FEATHER_TICKS, FLICK_TICKS, stripPath, type Telegraph, zigzag } from "./sky";

/** Two soft clouds that drift left slowly; they stand still when motion is reduced. */
export function Clouds({ width, drift }: { width: number; drift: number }) {
  const span = width + 160;
  const at = (start: number, speed: number): number =>
    ((((start - drift * speed) % span) + span) % span) - 80;
  return (
    <g class="spk-cloud">
      <g transform={`translate(${at(60, 0.12)} 90)`}>
        <ellipse cx="0" cy="0" rx="34" ry="12" />
        <ellipse cx="-16" cy="-8" rx="16" ry="11" />
        <ellipse cx="14" cy="-10" rx="20" ry="13" />
      </g>
      <g transform={`translate(${at(260, 0.08)} 230)`}>
        <ellipse cx="0" cy="0" rx="28" ry="10" />
        <ellipse cx="-12" cy="-7" rx="13" ry="9" />
        <ellipse cx="12" cy="-8" rx="16" ry="11" />
      </g>
    </g>
  );
}

/** A row of violet spikes hanging from the top edge; the floor strip is this turned upside down. */
export function SpikeStrip({
  width,
  depth,
  warn,
  tick,
  still,
  side,
  testId,
}: {
  width: number;
  depth: number;
  warn: Telegraph | null;
  tick: number;
  still: boolean;
  side: "top" | "bottom";
  testId: string;
}) {
  const shake = warn && !still ? Math.sin(tick * 1.9) * 2.4 : 0;
  const transform = side === "top" ? undefined : `translate(0 ${SKY_HEIGHT}) scale(1 -1)`;
  return (
    <g
      transform={transform}
      data-testid={testId}
      data-depth={depth.toFixed(1)}
      data-warn={warn ? "true" : "false"}
    >
      <path class="spk-spikes" d={stripPath(width, depth, shake)} />
      <polyline class="spk-edge" points={zigzag(width, depth, shake)} />
      {warn ? (
        <>
          <line
            class="spk-mark"
            x1="0"
            x2={width}
            y1={warn.depth}
            y2={warn.depth}
            style={{ opacity: 0.35 + warn.progress * 0.5 }}
          />
          <polyline
            class="spk-glow"
            points={zigzag(width, depth, shake)}
            style={{ opacity: 0.45 + warn.progress * 0.55 }}
          />
        </>
      ) : null}
    </g>
  );
}

/** Feathers that fly off a bird that has just been spiked. */
function Feathers({ age }: { age: number }) {
  if (age >= FEATHER_TICKS) return null;
  const fade = 1 - age / FEATHER_TICKS;
  return (
    <g class="spk-feathers" style={{ opacity: fade }}>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const angle = (i / 6) * Math.PI * 2 + 0.4;
        const x = Math.cos(angle) * age * 1.1;
        const y = Math.sin(angle) * age * 1.1 + age * age * 0.03;
        return (
          <ellipse
            key={i}
            cx={x}
            cy={y}
            rx="5"
            ry="2"
            transform={`rotate(${i * 50 + age * 6} ${x} ${y})`}
          />
        );
      })}
    </g>
  );
}

export interface BirdProps {
  x?: number;
  seat: Seat;
  y: number;
  vy: number;
  alive: boolean;
  /** Steps since the last flap, or null when the seat has not flapped yet. */
  sinceFlap: number | null;
  /** Steps since the bird was spiked; 0 while it flies. */
  sinceHit: number;
  still: boolean;
}

/** A round bird in the seat colour: belly, beak, eye and one stroke of wing that flicks on a flap. */
export function Bird({ seat, x = BIRD_X, y, vy, alive, sinceFlap, sinceHit, still }: BirdProps) {
  const tilt = alive ? Math.max(-30, Math.min(40, vy / 12)) : 90;
  const flick = !still && alive && sinceFlap !== null && sinceFlap < FLICK_TICKS;
  return (
    <g
      class={`spk-bird spk-bird--${seat}${alive ? "" : " spk-bird--out"}`}
      data-testid={`spike-bird-${seat}`}
      data-y={y.toFixed(1)}
      data-alive={alive ? "true" : "false"}
      transform={`translate(${x} ${y})`}
    >
      <g transform={`rotate(${tilt})`}>
        <ellipse class="spk-shadow" cx="1" cy="3" rx={BIRD_RADIUS} ry={BIRD_RADIUS - 1} />
        <circle class="spk-body" r={BIRD_RADIUS} />
        <ellipse class="spk-belly" cx="1" cy="5" rx="9" ry="6" />
        <polygon
          class="spk-beak"
          points={`${BIRD_RADIUS - 2},-2 ${BIRD_RADIUS + 9},2 ${BIRD_RADIUS - 2},6`}
        />
        {alive ? (
          <>
            <circle class="spk-eye" cx="5" cy="-5" r="4.2" />
            <circle class="spk-pupil" cx="6.4" cy="-5" r="1.8" />
          </>
        ) : (
          <path class="spk-cross" d="M2,-8 L9,-1 M9,-8 L2,-1" />
        )}
        <path
          class="spk-wing"
          d="M-9,2 C-14,-2 -16,6 -8,9"
          transform={`rotate(${flick ? -48 : 8} -8 3)`}
        />
      </g>
      {alive ? null : <Feathers age={still ? FEATHER_TICKS : sinceHit} />}
    </g>
  );
}
