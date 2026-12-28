import { COURT_H, RING_HALF_WIDTH } from "@web-games/two-player-core/games/87-hoop-flap";

const RING_RY = 9;

/** A hoop seen a little from above: the back rim and net sit behind the ball, the front rim over it. */
export function HoopBack({
  x,
  y,
  colour,
  active,
  testId,
}: {
  x: number;
  y: number;
  colour: string;
  active: boolean;
  testId: string;
}) {
  const a = RING_HALF_WIDTH;
  return (
    <g
      class={`hf-hoop${active ? "" : " hf-hoop--wait"}`}
      data-testid={testId}
      data-x={Math.round(x)}
      data-y={Math.round(y)}
      data-active={active ? "true" : "false"}
    >
      <path class="hf-hoop__wisp" d={`M ${x - 12} ${y - 22} q 12 -16 24 0 q -8 -4 -12 4`} />
      <path
        class="hf-hoop__net"
        d={`M ${x - a} ${y} L ${x - 20} ${y + 30} M ${x - a / 2} ${y + 4} L ${x - 10} ${y + 32} M ${x} ${y + 6} L ${x} ${y + 34} M ${x + a / 2} ${y + 4} L ${x + 10} ${y + 32} M ${x + a} ${y} L ${x + 20} ${y + 30} M ${x - 24} ${y + 14} Q ${x} ${y + 22} ${x + 24} ${y + 14}`}
      />
      <path
        class="hf-hoop__rim"
        d={`M ${x - a} ${y} A ${a} ${RING_RY} 0 0 1 ${x + a} ${y}`}
        style={{ stroke: colour }}
      />
    </g>
  );
}

export function HoopFront({ x, y, colour }: { x: number; y: number; colour: string }) {
  const a = RING_HALF_WIDTH;
  return (
    <g class="hf-hoop__front">
      <path
        class="hf-hoop__rim"
        d={`M ${x - a} ${y} A ${a} ${RING_RY} 0 0 0 ${x + a} ${y}`}
        style={{ stroke: colour }}
      />
      <path
        class="hf-hoop__glint"
        d={`M ${x - a + 8} ${y + 3} A ${a - 8} ${RING_RY - 3} 0 0 0 ${x + a - 8} ${y + 3}`}
      />
    </g>
  );
}

/** The ball: an orange sphere with curved seams and a small white wing on each side. */
export function Ball({
  x,
  y,
  flaps,
  still,
  testId,
}: {
  x: number;
  y: number;
  /** Counts flaps; a new value restarts the wing flick. */
  flaps: number;
  still: boolean;
  testId: string;
}) {
  const key = still ? 0 : flaps;
  return (
    <g
      class="hf-ball"
      data-testid={testId}
      data-x={Math.round(x * 10) / 10}
      data-y={Math.round(y * 10) / 10}
      data-flaps={flaps}
      transform={`translate(${x} ${y})`}
    >
      <ellipse class="hf-ball__shadow" cx="0" cy={COURT_H - y + 2} rx="12" ry="3" />
      <g key={`l${key}`} class="hf-wing hf-wing--l">
        <path d="M -12 -2 C -26 -16 -34 -6 -30 4 C -24 0 -18 2 -12 6 Z" />
        <path class="hf-wing__line" d="M -14 0 C -22 -4 -26 -2 -29 2" />
      </g>
      <g key={`r${key}`} class="hf-wing hf-wing--r">
        <path d="M 12 -2 C 26 -16 34 -6 30 4 C 24 0 18 2 12 6 Z" />
        <path class="hf-wing__line" d="M 14 0 C 22 -4 26 -2 29 2" />
      </g>
      <circle class="hf-ball__body" r="14" />
      <path
        class="hf-ball__seam"
        d="M -14 0 H 14 M 0 -14 V 14 M -9 -10 Q -4 0 -9 10 M 9 -10 Q 4 0 9 10"
      />
    </g>
  );
}

/** A burst of stars where the hoop was when a basket dropped. */
export function StarBurst({ x, y, testId }: { x: number; y: number; testId: string }) {
  const rays = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <g data-testid={testId} transform={`translate(${x} ${y})`}>
      <g class="hf-burst">
        {rays.map((i) => (
          <path
            key={i}
            class="hf-burst__ray"
            transform={`rotate(${i * 45})`}
            d="M 0 -14 L 3 -24 L 0 -34 L -3 -24 Z"
          />
        ))}
      </g>
    </g>
  );
}

/** Soft peach blocks that drift slowly behind the court. */
export function Scenery() {
  return (
    <g class="hf-blocks">
      <rect class="hf-block hf-block--a" x="24" y="60" width="64" height="28" rx="12" />
      <rect class="hf-block hf-block--b" x="230" y="140" width="84" height="32" rx="14" />
      <rect class="hf-block hf-block--c" x="90" y="250" width="56" height="26" rx="12" />
      <rect class="hf-block hf-block--d" x="270" y="300" width="50" height="22" rx="10" />
    </g>
  );
}
