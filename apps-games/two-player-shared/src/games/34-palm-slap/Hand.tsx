import type { ComponentChildren } from "preact";
import { sprite } from "../../themes/sprites";

/** One finger as [x, top, height]; the hand points up with the palm centre at the origin. */
const FINGERS: ReadonlyArray<readonly [number, number, number]> = [
  [-29, -34, 40],
  [-14.5, -52, 58],
  [0, -56, 62],
  [14.5, -44, 50],
];
const FINGER_W = 14;

/** The shapes of a hand, drawn twice: fat in ink for the outline, then in paper on top. */
function Shapes() {
  return (
    <>
      <rect x="-30" y="-8" width="60" height="54" rx="16" />
      {FINGERS.map(([x, top, h]) => (
        <rect key={x} x={x} y={top} width={FINGER_W} height={h} rx={FINGER_W / 2} />
      ))}
      <rect
        x="-5"
        y="-12"
        width="14"
        height="38"
        rx="7"
        transform="translate(-31 12) rotate(-52)"
      />
    </>
  );
}

export interface HandProps {
  /** Seat colour of the cuff. */
  colour: string;
  /** Turned half a turn so it faces down at the hand below it. */
  flipped?: boolean;
  testId: string;
  x: number;
  y: number;
  dodged: boolean;
  /** 0 to 1: how far the slap has gone, used for the wiggle-free swing tilt. */
  slap: number;
  wiggle?: boolean;
  children?: ComponentChildren;
}

/**
 * A flat open hand: four fingers, a thumb and a palm in off-white with an ink outline and a cuff
 * in the seat colour. The group's CSS transform glides it when motion is allowed.
 */
export function Hand({ colour, flipped, testId, x, y, dodged, slap, wiggle, children }: HandProps) {
  const picture = sprite("34-palm-slap", colour === "#FF6B57" ? "p1" : "p2");
  const tilt =
    (flipped ? 180 : 0) + (dodged ? (flipped ? -14 : 14) : 0) + slap * (flipped ? 6 : -6);
  return (
    <g
      class={`ps-hand${dodged ? " ps-hand--dodged" : ""}${wiggle ? " ps-hand--wiggle" : ""}`}
      data-testid={testId}
      data-dodged={dodged ? "true" : "false"}
      data-slap={slap.toFixed(2)}
      style={{ transform: `translate(${x}px, ${y}px) rotate(${tilt}deg)` }}
    >
      <g class="ps-hand__sway">
        <g class="ps-hand__ink">
          <Shapes />
        </g>
        <g class="ps-hand__paper">
          <Shapes />
        </g>
        <path class="ps-hand__crease" d="M-14 10Q0 20 16 8" />
        {picture && (
          <image href={picture} x={-28} y={-16} width={56} height={56} pointer-events="none" />
        )}
        <rect
          class="ps-hand__cuff"
          x="-32"
          y="42"
          width="64"
          height="18"
          rx="6"
          style={{ fill: colour }}
        />
        {children}
      </g>
    </g>
  );
}

/** A star burst of ink-outlined points, for a slap that lands. */
export function Burst({ x, y }: { x: number; y: number }) {
  const points = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2;
    const r = i % 2 === 0 ? 38 : 17;
    return `${(x + Math.cos(angle) * r).toFixed(1)},${(y + Math.sin(angle) * r).toFixed(1)}`;
  }).join(" ");
  return <polygon class="ps-burst" data-testid="palm-burst" points={points} />;
}

/** A soft puff for a slap that finds nothing. */
export function Puff({ x, y }: { x: number; y: number }) {
  return (
    <g class="ps-puff" data-testid="palm-puff">
      <circle cx={x - 16} cy={y + 6} r="13" />
      <circle cx={x + 6} cy={y - 8} r="17" />
      <circle cx={x + 24} cy={y + 8} r="11" />
    </g>
  );
}
