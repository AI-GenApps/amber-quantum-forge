import type { Point } from "@web-games/two-player-core";
import { type AimTone, toneColour } from "./tone";

export interface TrajectoryPreviewProps {
  /** The dots from `previewTrajectory`, in the seat's own frame. */
  points: readonly Point[];
  /** Size of the area the points live in, used as the SVG view box. */
  width: number;
  height: number;
  tone?: AimTone;
  /** Dot radius. Default 3. */
  dot?: number;
}

/** Dotted arc over the play area. The dots fade towards the end of the arc. */
export function TrajectoryPreview({
  points,
  width,
  height,
  tone = "neutral",
  dot = 3,
}: TrajectoryPreviewProps) {
  const colour = toneColour(tone);
  return (
    <svg
      class="aim-trajectory"
      data-testid="trajectory"
      data-dots={points.length}
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ pointerEvents: "none" }}
    >
      {points.map((p, index) => (
        <circle
          key={index}
          cx={p.x}
          cy={p.y}
          r={dot}
          fill={colour}
          fill-opacity={1 - (index / Math.max(1, points.length)) * 0.7}
        />
      ))}
    </svg>
  );
}
