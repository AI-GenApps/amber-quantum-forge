import { type Disc, LOAD_STEPS, ROWS } from "@web-games/two-player-core/games/50-bow-rush";
import { BOW_HALF, BOW_Y, HUD_H, PULL_MAX, rowY, VIEW_H, VIEW_W } from "./geometry";

/** The plum lane: soft diagonal stripes and a faint guide line at each target row. */
export function LaneBackdrop({ seat }: { seat: string }) {
  const id = `br-stripes-${seat}`;
  return (
    <g data-testid={`lane-${seat}`}>
      <defs>
        <pattern
          id={id}
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <rect width="40" height="40" class="br-lane" />
          <rect width="20" height="40" class="br-lane__stripe" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill={`url(#${id})`} />
      {ROWS.map((row, index) => (
        <line
          key={row.height}
          class="br-guide"
          x1="0"
          x2={VIEW_W}
          y1={rowY(index)}
          y2={rowY(index)}
        />
      ))}
      <rect x="0" y="0" width={VIEW_W} height={HUD_H} class="br-hud-band" />
    </g>
  );
}

const STAR = (r: number): string =>
  Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const turn = (Math.PI * i) / 5 - Math.PI / 2;
    return `${(Math.cos(turn) * radius).toFixed(2)},${(Math.sin(turn) * radius).toFixed(2)}`;
  }).join(" ");

/** A target disc: a bulls-eye of cream, coral and teal, or a small butter-gold disc with a star. */
export function TargetDisc({ disc, seat }: { disc: Disc; seat: string }) {
  const spec = ROWS[disc.row];
  if (!spec || !disc.alive) return null;
  const { radius } = spec;
  return (
    <g
      transform={`translate(${disc.x.toFixed(1)} ${rowY(disc.row)})`}
      data-testid={`disc-${seat}-${disc.row}`}
      data-x={disc.x.toFixed(1)}
      data-gold={spec.gold ? "true" : "false"}
    >
      {spec.gold ? (
        <>
          <circle r={radius} class="br-gold" />
          <circle r={radius * 0.72} class="br-gold__inner" />
          <polygon points={STAR(radius * 0.52)} class="br-gold__star" />
        </>
      ) : (
        <>
          <circle r={radius} class="br-disc__rim" />
          <circle r={radius * 0.7} class={disc.row === 0 ? "br-disc__ring" : "br-disc__ring2"} />
          <circle r={radius * 0.42} class="br-disc__rim" />
          <circle r={radius * 0.22} class={disc.row === 0 ? "br-disc__eye" : "br-disc__eye2"} />
        </>
      )}
    </g>
  );
}

/** An arrow with its tip at the origin and its shaft running down: butter tip, teal fletching. */
export function ArrowShape({ testId }: { testId?: string }) {
  return (
    <g data-testid={testId}>
      <line x1="0" y1="0" x2="0" y2="34" class="br-shaft" />
      <polygon points="0,-8 -4,3 4,3" class="br-tip" />
      <polygon points="0,34 -6,42 0,38 6,42" class="br-fletch" />
      <polygon points="0,26 -5,34 0,31 5,34" class="br-fletch" />
    </g>
  );
}

export interface BowProps {
  x: number;
  seat: string;
  drawSteps: number;
  drawing: boolean;
  loaded: boolean;
  locked: boolean;
  /** True while no arrow is flying, so one can sit on the string. */
  nocked: boolean;
  still: boolean;
}

/** The bow in the seat colour: a curved limb pair, a string that pulls back, a ring that fills. */
export function Bow({ x, seat, drawSteps, drawing, loaded, locked, nocked, still }: BowProps) {
  const progress = Math.min(1, drawSteps / LOAD_STEPS);
  const pull = progress * PULL_MAX;
  const ring = 2 * Math.PI * 40;
  const state = locked ? "locked" : loaded ? "loaded" : drawing ? "drawing" : "idle";
  return (
    <g
      transform={`translate(${x.toFixed(1)} ${BOW_Y})`}
      data-testid={`bow-${seat}`}
      data-state={state}
      data-x={x.toFixed(1)}
      data-progress={progress.toFixed(2)}
    >
      <circle r="40" class="br-ring__track" />
      <circle
        r="40"
        class={`br-ring br-ring--${state}${still ? " br-ring--still" : ""}`}
        stroke-dasharray={`${(ring * progress).toFixed(1)} ${ring.toFixed(1)}`}
        transform="rotate(-90)"
      />
      {nocked && (drawing || loaded) ? (
        <g transform={`translate(0 ${(14 + pull - 34).toFixed(1)})`}>
          <ArrowShape />
        </g>
      ) : null}
      <path class="br-string" d={`M${-BOW_HALF} 14 L0 ${(14 + pull).toFixed(1)} L${BOW_HALF} 14`} />
      <path class="br-limbs" d={`M${-BOW_HALF} 14 Q0 -28 ${BOW_HALF} 14`} />
      <circle cx={-BOW_HALF} cy="14" r="3.2" class="br-nock" />
      <circle cx={BOW_HALF} cy="14" r="3.2" class="br-nock" />
      <rect x="-4" y="-10" width="8" height="12" rx="3" class="br-grip" />
    </g>
  );
}

export interface PopProps {
  x: number;
  y: number;
  age: number;
  seat: string;
  gold: boolean;
  still: boolean;
}

const POP_STEPS = 24;
export const POP_LIFE = POP_STEPS;

/** A short burst where a disc was hit: rays that spread out and fade (a plain fading ring when still). */
export function Pop({ x, y, age, seat, gold, still }: PopProps) {
  const t = Math.min(1, age / POP_STEPS);
  const reach = still ? 22 : 10 + 26 * (1 - (1 - t) * (1 - t));
  return (
    <g
      transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
      opacity={(1 - t).toFixed(2)}
      data-testid={`pop-${seat}`}
      class={gold ? "br-pop br-pop--gold" : "br-pop"}
    >
      {still ? (
        <circle r={reach} class="br-pop__ring" />
      ) : (
        Array.from({ length: 8 }, (_, i) => {
          const turn = (Math.PI * i) / 4;
          return (
            <line
              key={turn}
              x1={Math.cos(turn) * reach * 0.55}
              y1={Math.sin(turn) * reach * 0.55}
              x2={Math.cos(turn) * reach}
              y2={Math.sin(turn) * reach}
              class="br-pop__ray"
            />
          );
        })
      )}
      {gold ? (
        <text class="br-pop__text" y="-12" text-anchor="middle">
          +2
        </text>
      ) : null}
    </g>
  );
}
