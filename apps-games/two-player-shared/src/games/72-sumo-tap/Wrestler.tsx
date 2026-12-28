export interface WrestlerProps {
  x: number;
  y: number;
  r: number;
  colour: string;
  /** Which way the wrestler faces: -1 up the screen, 1 down. */
  facing: -1 | 1;
  /** True while this wrestler is pushing hard enough to lean in. */
  pushing: boolean;
  /** True once the wrestler has been shoved out. */
  out: boolean;
  testId: string;
}

/**
 * A wrestler seen from above: a round body, a belt ring and a head in the seat colour with a small
 * topknot, and two fists out in front toward the rival.
 */
export function Wrestler({ x, y, r, colour, facing, pushing, out, testId }: WrestlerProps) {
  const lean = pushing ? facing * 3 : 0;
  return (
    <g
      class={`sm-wrestler${out ? " sm-wrestler--out" : ""}`}
      data-testid={testId}
      data-out={out ? "true" : "false"}
      style={{ transform: `translate(${x}px, ${y + lean}px)` }}
    >
      <circle class="sm-wrestler__shadow" cx="2" cy="4" r={r + 2} />
      <circle class="sm-wrestler__body" r={r} />
      <circle class="sm-wrestler__belt" r={r * 0.68} style={{ stroke: colour }} />
      <circle class="sm-wrestler__fist" cx={-r * 0.72} cy={facing * r * 0.78} r={r * 0.3} />
      <circle class="sm-wrestler__fist" cx={r * 0.72} cy={facing * r * 0.78} r={r * 0.3} />
      <circle class="sm-wrestler__head" cy={facing * r * 0.12} r={r * 0.44} />
      <circle
        class="sm-wrestler__knot"
        cy={-facing * r * 0.5}
        r={r * 0.2}
        style={{ fill: colour }}
      />
    </g>
  );
}

/** The soft puff where a wrestler has just left the ring. */
export function ShovePuff({ x, y }: { x: number; y: number }) {
  return (
    <g class="sm-puff" data-testid="sumo-puff">
      <circle cx={x - 16} cy={y} r="11" />
      <circle cx={x + 2} cy={y - 10} r="15" />
      <circle cx={x + 20} cy={y + 2} r="10" />
    </g>
  );
}
