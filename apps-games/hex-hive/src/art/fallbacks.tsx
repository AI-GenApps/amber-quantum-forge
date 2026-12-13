import { HEX_POINTS, scaledHexPoints } from "../board/geometry";
import { PALETTE } from "../theme/palette";

export interface SceneProps {
  readonly class?: string;
}

const CLUSTER: ReadonlyArray<readonly [number, number, string]> = [
  [0, 0, "#F0BE3C"],
  [1.6, -0.92, "#F6D868"],
  [1.6, 0.92, "#E8A02C"],
  [0, 1.84, "#F9EBA8"],
  [-1.6, 0.92, "#D9801F"],
  [-1.6, -0.92, "#F7C531"],
  [0, -1.84, "#B5521A"],
];

/** Seven honeycomb cells: the code-drawn key art until the generated art lands. */
export function KeyArt({ class: className }: SceneProps) {
  return (
    <svg class={className} viewBox="-3.4 -3.2 6.8 6.4" role="presentation" focusable="false">
      <rect x="-3.4" y="-3.2" width="6.8" height="6.4" fill={PALETTE.brown} />
      {CLUSTER.map(([x, y, fill]) => (
        <g key={`${x},${y}`}>
          <polygon
            points={scaledHexPoints(0.92, x, y)}
            fill={fill}
            stroke={PALETTE.cream}
            stroke-width="0.06"
          />
          <polygon
            points={scaledHexPoints(0.66, x, y)}
            fill="none"
            stroke={PALETTE.brown}
            stroke-opacity="0.3"
            stroke-width="0.05"
          />
        </g>
      ))}
      <path d="M-0.3 -0.1 q0.3 -0.5 0.6 0 q-0.3 0.5 -0.6 0z" fill={PALETTE.brown} opacity="0.55" />
    </svg>
  );
}

/** A faint comb pattern behind the board. */
export function BoardBackdrop({ class: className }: SceneProps) {
  return (
    <svg
      class={className}
      viewBox="-4 -4 8 8"
      preserveAspectRatio="xMidYMid slice"
      role="presentation"
      focusable="false"
    >
      <rect x="-4" y="-4" width="8" height="8" fill={PALETTE.brown} />
      {CLUSTER.map(([x, y]) => (
        <polygon
          key={`${x},${y}`}
          points={scaledHexPoints(1.1, x * 1.25, y * 1.25)}
          fill="none"
          stroke={PALETTE.amber}
          stroke-opacity="0.12"
          stroke-width="0.05"
        />
      ))}
    </svg>
  );
}

/** Round seal for the daily board: a comb cell inside a ring. */
export function DailyMedallion({ class: className }: SceneProps) {
  return (
    <svg class={className} viewBox="-1.2 -1.2 2.4 2.4" role="presentation" focusable="false">
      <circle r="1.1" fill={PALETTE.combRaised} stroke={PALETTE.amber} stroke-width="0.07" />
      <polygon
        points={HEX_POINTS.split(" ")
          .map((pair) =>
            pair
              .split(",")
              .map((n) => Number(n) * 0.6)
              .join(","),
          )
          .join(" ")}
        fill={PALETTE.amber}
      />
      <circle r="0.18" fill={PALETTE.brown} />
    </svg>
  );
}

/** App icon: one amber cell on the dark comb. */
export function AppIcon({ class: className }: SceneProps) {
  return (
    <svg class={className} viewBox="-1.2 -1.2 2.4 2.4" role="presentation" focusable="false">
      <rect x="-1.2" y="-1.2" width="2.4" height="2.4" rx="0.5" fill={PALETTE.brown} />
      <polygon
        points={scaledHexPoints(0.8)}
        fill={PALETTE.amber}
        stroke={PALETTE.cream}
        stroke-width="0.06"
      />
      <polygon
        points={scaledHexPoints(0.5)}
        fill="none"
        stroke={PALETTE.brown}
        stroke-opacity="0.35"
        stroke-width="0.06"
      />
    </svg>
  );
}
