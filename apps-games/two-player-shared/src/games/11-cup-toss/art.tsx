import { BALL_RADIUS, CUP_MOUTH } from "@web-games/two-player-core/games/11-cup-toss";
import { type TableLayout, toPixels } from "./geometry";

/** The pine table seen from above: planks, a faint guide down the middle and the throwing line. */
export function TableArt({ layout }: { layout: TableLayout }) {
  const { left, top, width, height, scale } = layout;
  const planks = [0.25, 0.5, 0.75];
  const line = toPixels(layout, 0, 146).y;
  return (
    <g data-testid="cup-table">
      <rect
        class="ct-edge"
        x={left - 6}
        y={top - 6}
        width={width + 12}
        height={height + 12}
        rx={14}
      />
      <rect class="ct-wood" x={left} y={top} width={width} height={height} rx={10} />
      {planks.map((share) => (
        <line
          key={share}
          class="ct-grain"
          x1={left + width * share}
          y1={top + 6}
          x2={left + width * share}
          y2={top + height - 6}
        />
      ))}
      <line class="ct-guide" x1={left + width / 2} y1={top + 10} x2={left + width / 2} y2={line} />
      <line class="ct-throw-line" x1={left + 10} y1={line} x2={left + width - 10} y2={line} />
      <circle
        class="ct-rest"
        cx={toPixels(layout, 50, 150).x}
        cy={toPixels(layout, 50, 150).y}
        r={6 * scale}
      />
    </g>
  );
}

/** A paper cup seen from above: a cream rim, the seat colour inside, a dark mouth. */
export function CupArt({
  cx,
  cy,
  scale,
  testid,
}: {
  cx: number;
  cy: number;
  scale: number;
  testid: string;
}) {
  const r = CUP_MOUTH * scale;
  return (
    <g data-testid={testid} transform={`translate(${cx} ${cy})`}>
      <ellipse class="ct-cup-shadow" cx={r * 0.18} cy={r * 0.28} rx={r * 1.05} ry={r * 1.02} />
      <circle class="ct-cup-rim" r={r} />
      <circle class="ct-cup-body" r={r * 0.82} />
      <circle class="ct-cup-mouth" r={r * 0.58} />
      <path
        class="ct-cup-shine"
        d={`M${-r * 0.62} ${-r * 0.2}A${r * 0.66} ${r * 0.66} 0 0 1 ${-r * 0.1} ${-r * 0.64}`}
      />
    </g>
  );
}

/** The ball: a white disc with a soft shadow; `lift` raises it off the table in flight. */
export function BallArt({
  cx,
  cy,
  scale,
  lift,
  fade,
  testid,
}: {
  cx: number;
  cy: number;
  scale: number;
  lift: number;
  fade: number;
  testid: string;
}) {
  const r = Math.max(BALL_RADIUS * scale, 4.5) * (1 + lift * 0.5);
  return (
    <g data-testid={testid} opacity={fade}>
      <ellipse class="ct-ball-shadow" cx={cx} cy={cy + 3} rx={r} ry={r * 0.6} />
      <circle class="ct-ball" cx={cx} cy={cy - lift * 26} r={r} />
      <circle class="ct-ball-shine" cx={cx - r * 0.3} cy={cy - lift * 26 - r * 0.3} r={r * 0.28} />
    </g>
  );
}

/** A soft burst of drops where a ball fell in a cup. */
export function SplashBurst({ cx, cy, age }: { cx: number; cy: number; age: number }) {
  const grow = Math.min(1, age / 18);
  const drops = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
  return (
    <g data-testid="cup-splash" opacity={1 - grow * 0.8}>
      {drops.map((angle) => (
        <circle
          key={angle}
          class="ct-drop"
          cx={cx + Math.cos(angle) * (8 + grow * 18)}
          cy={cy + Math.sin(angle) * (8 + grow * 18)}
          r={3.2 - grow * 1.6}
        />
      ))}
      <circle class="ct-splash-ring" cx={cx} cy={cy} r={6 + grow * 14} />
    </g>
  );
}

/** A small cross or ring marking where the last ball landed. */
export function LandingMark({ cx, cy, hit }: { cx: number; cy: number; hit: boolean }) {
  return (
    <g
      data-testid="cup-mark"
      data-hit={hit ? "true" : "false"}
      transform={`translate(${cx} ${cy})`}
    >
      {hit ? (
        <circle class="ct-mark-ring" r={7} />
      ) : (
        <path class="ct-mark-cross" d="M-5 -5L5 5M5 -5L-5 5" />
      )}
    </g>
  );
}

/** Six little cups for the strip: standing in the rival's colour, gone as a hollow ring. */
export function CupPips({ standing, total }: { standing: number; total: number }) {
  return (
    <g data-testid="cup-pips" data-standing={standing}>
      {Array.from({ length: total }, (_, i) => (
        <circle
          // The pips are fixed places in the strip, so the slot number names each one.
          key={i}
          class={i < standing ? "ct-pip ct-pip--up" : "ct-pip ct-pip--down"}
          cx={i * 18}
          cy={0}
          r={6}
        />
      ))}
    </g>
  );
}
