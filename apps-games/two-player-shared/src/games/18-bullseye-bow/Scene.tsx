import { FACE_RADIUS, RINGS } from "@web-games/two-player-core/games/18-bullseye-bow";
import { FACE_X, FACE_Y, GROUND_Y, SCALE, VIEW_H, VIEW_W } from "./geometry";

const RING_CLASS: Record<number, string> = {
  10: "bb-ring bb-ring--gold",
  8: "bb-ring bb-ring--coral",
  6: "bb-ring bb-ring--plum",
  4: "bb-ring bb-ring--teal",
  2: "bb-ring bb-ring--cream",
};

/** Rows of small pines: triangles in two tones, spread over a ridge. */
const pines = (count: number, baseY: number, size: number, phase: number): string[] =>
  Array.from({ length: count }, (_, i) => {
    const x = ((i + phase) * VIEW_W) / count + (i % 2) * 6;
    const h = size * (0.8 + ((i * 7) % 5) / 10);
    return `M${x.toFixed(1)} ${baseY - h} L${(x - size * 0.42).toFixed(1)} ${baseY} L${(x + size * 0.42).toFixed(1)} ${baseY} Z`;
  });

/** A soft morning valley: sky, two ridges of pines, a grass strip. Drawn once per seat. */
export function Valley() {
  return (
    <g data-testid="valley">
      <rect width={VIEW_W} height={VIEW_H} class="bb-sky" />
      <path
        class="bb-ridge bb-ridge--far"
        d={`M0 250 Q80 200 170 240 T340 226 L${VIEW_W} 236 V${GROUND_Y} H0 Z`}
      />
      {pines(14, 262, 34, 0.3).map((d) => (
        <path key={d} d={d} class="bb-pine bb-pine--far" />
      ))}
      <path
        class="bb-ridge bb-ridge--near"
        d={`M0 296 Q100 262 200 290 T${VIEW_W} 280 V${GROUND_Y} H0 Z`}
      />
      {pines(10, 312, 46, 0.1).map((d) => (
        <path key={d} d={d} class="bb-pine bb-pine--near" />
      ))}
      <rect y={GROUND_Y - 6} width={VIEW_W} height={VIEW_H - GROUND_Y + 6} class="bb-grass" />
      <path
        class="bb-grass__tuft"
        d={`M0 ${GROUND_Y + 14} H${VIEW_W} M0 ${GROUND_Y + 30} H${VIEW_W}`}
      />
    </g>
  );
}

/** A round straw board on a wooden tripod: butter, teal, plum and coral rings round a gold centre. */
export function Board() {
  const rim = (FACE_RADIUS + 4) * SCALE;
  return (
    <g data-testid="board">
      <g class="bb-legs">
        <line x1={FACE_X - 38} y1={FACE_Y + 70} x2={FACE_X - 72} y2={GROUND_Y} />
        <line x1={FACE_X + 38} y1={FACE_Y + 70} x2={FACE_X + 72} y2={GROUND_Y} />
        <line x1={FACE_X} y1={FACE_Y + 90} x2={FACE_X} y2={GROUND_Y + 4} />
      </g>
      <circle cx={FACE_X} cy={FACE_Y} r={rim} class="bb-straw" />
      <circle cx={FACE_X} cy={FACE_Y} r={rim - 4} class="bb-straw__edge" />
      {[...RINGS].reverse().map((ring) => (
        <circle
          key={ring.edge}
          cx={FACE_X}
          cy={FACE_Y}
          r={ring.edge * SCALE}
          class={RING_CLASS[ring.points] ?? "bb-ring"}
        />
      ))}
      {RINGS.map((ring, i) => (
        <text
          key={ring.edge}
          x={FACE_X}
          y={FACE_Y - ((ring.edge + (RINGS[i - 1]?.edge ?? 0)) / 2) * SCALE + 3}
          text-anchor="middle"
          class="bb-ring__label"
          data-points={ring.points}
        >
          {ring.points}
        </text>
      ))}
    </g>
  );
}

const SOCK_STRIPES = ["coral", "cream", "coral", "cream"] as const;

/** A windsock on a pole: it streams toward the wind, fuller and flatter the stronger the wind. */
export function Windsock({ wind, max }: { wind: number; max: number }) {
  const strength = Math.min(1, Math.abs(wind) / Math.max(1, max));
  const dir = Math.abs(wind) < 0.25 ? 0 : wind > 0 ? 1 : -1;
  const angle = -dir * (12 + 76 * strength);
  const number = Math.abs(wind).toFixed(1);
  const chevrons =
    dir === 0
      ? "calm"
      : dir > 0
        ? `${"›".repeat(Math.max(1, Math.ceil(strength * 3)))}`
        : `${"‹".repeat(Math.max(1, Math.ceil(strength * 3)))}`;
  return (
    <g data-testid="windsock" data-wind={wind.toFixed(1)} data-direction={dir} data-number={number}>
      <line x1="46" y1="126" x2="46" y2="66" class="bb-pole" />
      <circle cx="46" cy="64" r="3.4" class="bb-pole__cap" />
      <g transform={`rotate(${angle.toFixed(1)} 46 66)`}>
        {SOCK_STRIPES.map((tone, i) => {
          const y0 = 66 + i * 9;
          const w0 = 11 - i * 1.7;
          const w1 = 11 - (i + 1) * 1.7;
          return (
            <path
              key={`${tone}-${y0}`}
              class={`bb-sock bb-sock--${tone}`}
              d={`M${46 - w0} ${y0} L${46 + w0} ${y0} L${46 + w1} ${y0 + 9} L${46 - w1} ${y0 + 9} Z`}
            />
          );
        })}
      </g>
      <text x="46" y="146" text-anchor="middle" class="bb-wind__number" data-testid="wind-number">
        {dir === 0 ? "0" : number}
      </text>
      <text x="46" y="161" text-anchor="middle" class="bb-wind__chevrons">
        {chevrons}
      </text>
    </g>
  );
}
