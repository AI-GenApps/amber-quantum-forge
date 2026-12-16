export interface RollerProps {
  x: number;
  y: number;
  colour: string;
  /** Which way the handle trails: 1 down the seat's frame, -1 up. */
  handle: 1 | -1;
  testId: string;
  /** Board-frame position, for tests and screen readers. */
  board: { x: number; y: number };
}

/** A paint roller in cell units: a bar the width of the brush and a bent handle in the seat colour. */
export function Roller({ x, y, colour, handle, testId, board }: RollerProps) {
  const d = handle;
  return (
    <g
      class="splat-roller"
      data-testid={testId}
      data-x={board.x.toFixed(2)}
      data-y={board.y.toFixed(2)}
      transform={`translate(${x} ${y})`}
    >
      <path class="splat-roller__handle-ink" d={`M0 ${0.5 * d}L0 ${2.3 * d}L1.2 ${3.1 * d}`} />
      <path
        class="splat-roller__handle"
        d={`M0 ${0.5 * d}L0 ${2.3 * d}L1.2 ${3.1 * d}`}
        style={{ stroke: colour }}
      />
      <circle class="splat-roller__grip" cx="1.2" cy={3.1 * d} r="0.5" style={{ fill: colour }} />
      <rect
        class="splat-roller__bar"
        x="-1.7"
        y="-0.6"
        width="3.4"
        height="1.2"
        rx="0.6"
        style={{ fill: colour }}
      />
      <rect class="splat-roller__shine" x="-1.3" y="-0.35" width="2" height="0.3" rx="0.15" />
    </g>
  );
}

/** A small marker on the edge of a seat's view that points toward a roller out of sight. */
export function EdgeMarker({
  x,
  y,
  colour,
  testId,
}: {
  x: number;
  y: number;
  colour: string;
  testId: string;
}) {
  return (
    <g class="splat-marker" data-testid={testId} transform={`translate(${x} ${y})`}>
      <path d="M0 -0.9L1.3 0.9H-1.3Z" style={{ fill: colour }} />
    </g>
  );
}

/** The burst drawn when the 45 s run out. */
export function Splat({ x, y }: { x: number; y: number }) {
  const points = Array.from({ length: 20 }, (_, i) => {
    const angle = (i / 20) * Math.PI * 2;
    const r = i % 2 === 0 ? 7.5 : 4.2;
    return `${(x + Math.cos(angle) * r).toFixed(2)},${(y + Math.sin(angle) * r).toFixed(2)}`;
  }).join(" ");
  return <polygon class="splat-burst" data-testid="splat-burst" points={points} />;
}
