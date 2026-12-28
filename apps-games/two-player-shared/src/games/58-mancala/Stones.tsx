import { sprite } from "../../themes/sprites";

/** Pebbles are drawn in code: cream discs with a dark rim and a pale highlight. */
const TONES = ["#fff3d6", "#f6e2b8", "#ecd7a8"] as const;
const GOLDEN = 2.399963;
/** A pit shows at most this many pebbles; the written count says the rest. */
const MAX_PEBBLES = 12;

export interface StonesProps {
  count: number;
  cx: number;
  cy: number;
  /** Radius of the dish the pebbles lie in. */
  radius: number;
}

/** Pebble `i` has the same spot whatever the count, so sowing adds stones without shuffling the rest. */
const pebbleAt = (i: number, radius: number): { x: number; y: number; r: number } => {
  const angle = i * GOLDEN;
  const spread = radius * 0.7 * Math.sqrt((i + 0.6) / (MAX_PEBBLES + 1));
  return { x: Math.cos(angle) * spread, y: Math.sin(angle) * spread, r: radius * 0.2 };
};

export function Stones({ count, cx, cy, radius }: StonesProps) {
  const shown = Math.min(count, MAX_PEBBLES);
  const pebbles = [];
  for (let i = 0; i < shown; i += 1) {
    const { x, y, r } = pebbleAt(i, radius);
    const href = sprite("58-mancala", i % 2 ? "p1" : "p2");
    if (href) {
      pebbles.push(
        <g key={i} class="mancala-pebble" transform={`translate(${cx + x} ${cy + y})`}>
          <image href={href} x={-r * 1.2} y={-r * 1.2} width={r * 2.4} height={r * 2.4} />
        </g>,
      );
      continue;
    }
    pebbles.push(
      <g key={i} class="mancala-pebble" transform={`translate(${cx + x} ${cy + y})`}>
        <circle r={r} fill={TONES[i % TONES.length]} stroke="#3b2f1c" stroke-width="1" />
        <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.28} fill="#ffffff" fill-opacity="0.65" />
      </g>,
    );
  }
  return <>{pebbles}</>;
}
