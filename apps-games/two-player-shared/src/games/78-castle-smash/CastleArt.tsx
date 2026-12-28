import { type Soldier, SPLASH_RADIUS } from "@web-games/two-player-core/games/78-castle-smash";
import { CANNON_Y, FAR_Y, laneSpan, laneY, MUZZLE_Y, STAGE, WALL_Y } from "./courtyard";

const PEBBLES: readonly (readonly [number, number, number])[] = [
  [70, 110, 3],
  [118, 168, 2.2],
  [262, 132, 3.4],
  [300, 214, 2.4],
  [92, 262, 3],
  [226, 292, 2.2],
  [280, 330, 3.2],
  [140, 82, 2],
  [58, 330, 2.6],
];

/** Pale gravel with a few pebbles and a soft centre line; the lane runs down the middle. */
export function Courtyard() {
  return (
    <g class="cs-yard">
      <rect class="cs-gravel" x="0" y="0" width={STAGE.width} height={STAGE.height} />
      <rect
        class="cs-lane"
        x="52"
        y={FAR_Y - 10}
        width={STAGE.width - 104}
        height={WALL_Y - FAR_Y + 10}
        rx="18"
      />
      <line class="cs-centre" x1={STAGE.width / 2} y1={FAR_Y} x2={STAGE.width / 2} y2={WALL_Y} />
      {PEBBLES.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} class="cs-pebble" cx={x} cy={y} r={r} />
      ))}
    </g>
  );
}

const BLOCKS = [0, 1, 2, 3, 4, 5] as const;

interface WallProps {
  /** The rival's wall at the top of the lane. */
  far?: boolean;
  /** Rounded slate blocks in two staggered rows. */
  y: number;
}

/** A low wall of rounded slate blocks with a lantern at each end. */
export function Wall({ far = false, y }: WallProps) {
  return (
    <g class={`cs-wall${far ? " cs-wall--far" : ""}`}>
      {[0, 1].map((row) =>
        BLOCKS.map((n) => (
          <rect
            key={`${row}-${n}`}
            class={`cs-block cs-block--${(n + row) % 2}`}
            x={-14 + n * 62 + (row % 2) * 31}
            y={y + row * 30}
            width="58"
            height="27"
            rx="9"
          />
        )),
      )}
      {[20, STAGE.width - 20].map((x) => (
        <g key={x} transform={`translate(${x} ${y + (far ? 56 : 2)})`}>
          <rect class="cs-post" x="-2.5" y="-16" width="5" height="16" rx="2" />
          <circle class="cs-lantern-glow" cx="0" cy="-22" r="12" />
          <circle class="cs-lantern" cx="0" cy="-22" r="6" />
        </g>
      ))}
    </g>
  );
}

export interface CannonArtProps {
  /** Share of the charge so far, 0 to 1. */
  power: number;
  held: boolean;
  /** Share of the reload still to wait, 0 to 1. */
  reload: number;
  /** Changes with every shot so the recoil animation plays again. */
  shots: number;
  still: boolean;
}

const RING_R = 30;
const RING_LENGTH = 2 * Math.PI * RING_R;

/** A bronze barrel on a wooden cradle with brass bands, a seat-colour flag, and the power ring. */
export function CannonArt({ power, held, reload, shots, still }: CannonArtProps) {
  const full = held && power >= 1;
  return (
    <g
      class="cs-cannon"
      data-testid="cannon"
      transform={`translate(${STAGE.width / 2} ${CANNON_Y})`}
    >
      <circle class="cs-ring-track" r={RING_R} />
      <circle
        class={`cs-ring${full ? " cs-ring--full" : ""}`}
        r={RING_R}
        data-testid="charge-ring"
        data-power={power.toFixed(2)}
        stroke-dasharray={`${(held ? power : 0) * RING_LENGTH} ${RING_LENGTH}`}
        transform="rotate(-90)"
      />
      {reload > 0 ? (
        <circle
          class="cs-ring-reload"
          r={RING_R + 5}
          stroke-dasharray={`${reload * 2 * Math.PI * (RING_R + 5)} ${2 * Math.PI * (RING_R + 5)}`}
          transform="rotate(-90)"
        />
      ) : null}
      <g key={still ? 0 : shots} class={still ? "" : "cs-recoil"}>
        <rect class="cs-barrel" x="-11" y={MUZZLE_Y - CANNON_Y} width="22" height="46" rx="8" />
        <rect class="cs-band" x="-12.5" y={MUZZLE_Y - CANNON_Y + 4} width="25" height="6" rx="3" />
        <rect
          class="cs-band"
          x="-12.5"
          y={MUZZLE_Y - CANNON_Y + 22}
          width="25"
          height="5"
          rx="2.5"
        />
        <ellipse class="cs-bore" cx="0" cy={MUZZLE_Y - CANNON_Y + 2} rx="6" ry="3" />
      </g>
      <path class="cs-cradle" d="M -26 20 L -18 -2 L 18 -2 L 26 20 Z" />
      <circle class="cs-wheel" cx="-20" cy="14" r="9" />
      <circle class="cs-wheel" cx="20" cy="14" r="9" />
      <circle class="cs-hub" cx="-20" cy="14" r="3" />
      <circle class="cs-hub" cx="20" cy="14" r="3" />
      <line class="cs-pole" x1="30" y1="14" x2="30" y2="-18" />
      <path class="cs-flag" d="M 30 -18 L 48 -12 L 30 -6 Z" />
    </g>
  );
}

/** The rival's cannon stub on the far wall: it glows while the rival reloads. */
export function RivalStub({ reloading }: { reloading: boolean }) {
  return (
    <g
      class={`cs-stub${reloading ? " cs-stub--reload" : ""}`}
      data-testid="rival-stub"
      data-reloading={reloading ? "true" : "false"}
      transform={`translate(${STAGE.width / 2} ${FAR_Y - 22})`}
    >
      <rect class="cs-barrel" x="-9" y="-6" width="18" height="22" rx="7" />
      <rect class="cs-band" x="-10" y="2" width="20" height="4" rx="2" />
      <circle class="cs-stub__lamp" cx="0" cy="-10" r="3.5" />
    </g>
  );
}

const HEAVY_HP = 2;

interface SoldierArtProps {
  soldier: Soldier;
  still: boolean;
}

/**
 * A peg-like toy soldier on a round base, walking down the lane. A runner has a feathered cap, a
 * heavy a tall tower shield that cracks after the first hit. No faces, no swords.
 */
export function SoldierArt({ soldier, still }: SoldierArtProps) {
  const { type, dist, wobble, hp, id } = soldier;
  const heavy = type === "heavy";
  const top = heavy ? -34 : -28;
  return (
    <g
      class={`cs-soldier cs-soldier--${type}`}
      data-testid={`soldier-${id}`}
      data-type={type}
      data-dist={dist.toFixed(1)}
      data-hp={hp}
      transform={`translate(${STAGE.width / 2 + wobble} ${laneY(dist)})`}
    >
      <ellipse class="cs-soldier__base" cx="0" cy="1" rx="12" ry="5" />
      <g class={still ? "" : "cs-soldier__bob"} style={{ animationDelay: `${(id % 5) * -90}ms` }}>
        <path
          class="cs-soldier__body"
          d={`M -7 -2 Q -9 ${top + 10} 0 ${top + 6} Q 9 ${top + 10} 7 -2 Z`}
        />
        <circle class="cs-soldier__head" cx="0" cy={top} r="7" />
        <path class="cs-soldier__cap" d={`M -7.4 ${top - 1} Q 0 ${top - 12} 7.4 ${top - 1} Z`} />
        {type === "runner" ? (
          <path
            class="cs-soldier__feather"
            d={`M 3 ${top - 8} Q 14 ${top - 16} 12 ${top - 4} Q 8 ${top - 9} 3 ${top - 8} Z`}
          />
        ) : null}
        {heavy ? (
          <>
            <rect class="cs-soldier__shield" x="-9" y={top + 8} width="18" height="30" rx="8" />
            <line class="cs-soldier__stripe" x1="0" y1={top + 11} x2="0" y2={top + 35} />
            {hp < HEAVY_HP ? (
              <path
                class="cs-soldier__crack"
                d={`M -5 ${top + 12} L 0 ${top + 20} L -3 ${top + 25} L 4 ${top + 33}`}
              />
            ) : null}
          </>
        ) : null}
      </g>
    </g>
  );
}

/** Where the cannon aims: a ring the size of the splash, with a short cross, on the lane. */
export function LandingMarker({ range, ready }: { range: number; ready: boolean }) {
  const y = laneY(range);
  const r = laneSpan(SPLASH_RADIUS);
  return (
    <g
      class={`cs-marker${ready ? "" : " cs-marker--wait"}`}
      data-testid="landing-marker"
      data-range={range.toFixed(0)}
    >
      <line
        class="cs-aimline"
        x1={STAGE.width / 2}
        y1={MUZZLE_Y - 6}
        x2={STAGE.width / 2}
        y2={y + r}
      />
      <circle class="cs-marker__ring" cx={STAGE.width / 2} cy={y} r={r} />
      <path
        class="cs-marker__cross"
        d={`M ${STAGE.width / 2 - 7} ${y} H ${STAGE.width / 2 + 7} M ${STAGE.width / 2} ${y - 7} V ${y + 7}`}
      />
    </g>
  );
}

/** The dust ring where the last ball landed; it fades on its own, or stays faint when motion is reduced. */
export function DustRing({ landing, still }: { landing: number; still: boolean }) {
  return (
    <circle
      class={`cs-dust${still ? " cs-dust--still" : ""}`}
      data-testid="dust-ring"
      cx={STAGE.width / 2}
      cy={laneY(landing)}
      r={laneSpan(SPLASH_RADIUS)}
    />
  );
}
