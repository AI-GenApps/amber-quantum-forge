import type { Point, Seat } from "@web-games/two-player-core";

/** A flat ball in a seat's colour. Own-colour balls carry a dot, rival-colour balls a bar. */
export function BallGlyph({
  r,
  colour,
  mine,
  claimed,
  fading,
}: {
  r: number;
  colour: Seat;
  mine: boolean;
  claimed: boolean;
  fading: boolean;
}) {
  return (
    <g class={`gator-ball gator-ball--${colour}${fading ? " gator-ball--fading" : ""}`}>
      {claimed ? <circle class="gator-ball__claim" r={r + 5} /> : null}
      <circle class="gator-ball__disc" r={r} />
      <path
        class="gator-ball__shine"
        d={`M${-r * 0.55} ${-r * 0.2} A${r * 0.62} ${r * 0.62} 0 0 1 ${-r * 0.1} ${-r * 0.6}`}
      />
      {mine ? (
        <circle class="gator-ball__mark" r={r * 0.22} cy={r * 0.1} />
      ) : (
        <rect
          class="gator-ball__mark"
          x={-r * 0.4}
          y={r * 0.1 - 2.2}
          width={r * 0.8}
          height="4.4"
          rx="2.2"
        />
      )}
    </g>
  );
}

export interface GatorProps {
  /** The middle of the gator's body, at the near wall. */
  home: Point;
  /** Where the head is now: at home, or stretched toward a ball. */
  head: Point;
  seat: Seat;
  /** True while the jaws are open on the ball. */
  open: boolean;
  /** True while the neck cooldown blocks another tap. */
  busy: boolean;
}

/** A flat gator: a round body with stripes and stubby feet, a tube neck and a head with big eyes. */
export function Gator({ home, head, seat, open, busy }: GatorProps) {
  const dx = head.x - home.x;
  const dy = head.y - home.y;
  const turn = Math.hypot(dx, dy) < 2 ? 0 : (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  return (
    <g class={`gator gator--${seat}${busy ? " gator--busy" : ""}`} data-testid="gator">
      <path
        class="gator__tail"
        d={`M${home.x + 40} ${home.y + 12} q34 -2 40 -22 q-14 6 -40 -4 Z`}
      />
      <ellipse class="gator__body" cx={home.x} cy={home.y + 12} rx="56" ry="30" />
      <path
        class="gator__stripe"
        d={`M${home.x - 28} ${home.y + 8} q28 14 56 0 M${home.x - 22} ${home.y + 22} q22 10 44 0`}
      />
      {[-44, 44].map((dxFoot) => (
        <circle key={dxFoot} class="gator__foot" cx={home.x + dxFoot} cy={home.y + 34} r="10" />
      ))}
      <line class="gator__neck-edge" x1={home.x} y1={home.y} x2={head.x} y2={head.y} />
      <line class="gator__neck" x1={home.x} y1={home.y} x2={head.x} y2={head.y} />
      <g transform={`translate(${head.x} ${head.y}) rotate(${turn})`} data-testid="gator-head">
        <rect class="gator__head" x="-17" y="-34" width="34" height="46" rx="16" />
        {open ? (
          <ellipse class="gator__mouth" cx="0" cy="-30" rx="11" ry="9" />
        ) : (
          <path class="gator__smile" d="M-9 -29 q9 6 18 0" />
        )}
        {[-9, 9].map((ex) => (
          <g key={ex}>
            <circle class="gator__eye" cx={ex} cy="-6" r="7.5" />
            <circle class="gator__pupil" cx={ex} cy="-7" r="3.2" />
          </g>
        ))}
      </g>
    </g>
  );
}
