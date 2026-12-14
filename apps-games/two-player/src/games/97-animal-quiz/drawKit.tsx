import type { JSX } from "preact";

/** Shared pieces for the animal drawings: a 48 by 40 canvas, flat colours, round shapes. */
export const INK = "#1E1B2E";
export const WHITE = "#F8F6FB";

/** A pair of round eyes with a small shine. */
export function Eyes({
  x = 24,
  y = 20,
  gap = 7,
  r = 2,
  color = INK,
}: {
  x?: number;
  y?: number;
  gap?: number;
  r?: number;
  color?: string;
}) {
  return (
    <g>
      <circle cx={x - gap} cy={y} r={r} fill={color} />
      <circle cx={x + gap} cy={y} r={r} fill={color} />
      <circle cx={x - gap + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill={WHITE} />
      <circle cx={x + gap + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill={WHITE} />
    </g>
  );
}

/** One animal's art: the shapes inside the 48 by 40 canvas. */
export type Drawing = () => JSX.Element;
