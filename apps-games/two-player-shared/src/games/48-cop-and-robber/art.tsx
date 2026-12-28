import type { ConeView, Mover, Vec } from "@web-games/two-player-core/games/48-cop-and-robber";
import {
  COIN_PICK_R,
  COP_R,
  PLANT_R,
  ROBBER_R,
  ROOM_H,
  ROOM_W,
} from "@web-games/two-player-core/games/48-cop-and-robber";
import { conePath, type RoomFrame } from "./frame";

/** Tile seams of the night room: a faint grid of 20 unit tiles. */
const SEAMS_X = [20, 40, 60, 80];
const SEAMS_Y = [20, 40, 60, 80, 100, 120, 140];

/** The dark ground, the tiled room and its wall. Drawn once per seat, identical for both. */
export function Room({ frame }: { frame: RoomFrame }) {
  return (
    <g class="cr-room">
      <rect class="cr-ground" x={frame.left} y={frame.top} width={frame.wide} height={frame.high} />
      <rect class="cr-floor" x="0" y="0" width={ROOM_W} height={ROOM_H} rx="3" />
      {SEAMS_X.map((x) => (
        <line key={`x${x}`} class="cr-seam" x1={x} y1="0" x2={x} y2={ROOM_H} />
      ))}
      {SEAMS_Y.map((y) => (
        <line key={`y${y}`} class="cr-seam" x1="0" y1={y} x2={ROOM_W} y2={y} />
      ))}
      <rect class="cr-wall" x="0" y="0" width={ROOM_W} height={ROOM_H} rx="3" />
    </g>
  );
}

const LOBES = [0, 1, 2, 3, 4, 5, 6].map((i) => {
  const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(angle) * PLANT_R * 0.62, y: Math.sin(angle) * PLANT_R * 0.62 };
});

/** A round shrub in a pot: seven rounded leaf lobes round a darker heart (solid cover). */
export function Plant({ at, testId }: { at: Vec; testId: string }) {
  return (
    <g class="cr-plant" data-testid={testId} transform={`translate(${at.x} ${at.y})`}>
      <circle class="cr-pot" r={PLANT_R} />
      {LOBES.map((lobe, i) => (
        <circle
          key={i}
          class={i % 2 ? "cr-lobe" : "cr-lobe cr-lobe--b"}
          cx={lobe.x}
          cy={lobe.y}
          r={PLANT_R * 0.5}
        />
      ))}
      <circle class="cr-heart" r={PLANT_R * 0.36} />
    </g>
  );
}

/** A gold coin with a star mark; it rocks a little unless motion is reduced. */
export function Coin({
  at,
  tick,
  rock,
  testId,
}: {
  at: Vec;
  tick: number;
  rock: boolean;
  testId: string;
}) {
  const squash = rock ? 0.78 + 0.22 * Math.abs(Math.cos((tick + at.x * 3) / 24)) : 1;
  return (
    <g
      class="cr-coin"
      data-testid={testId}
      data-x={at.x.toFixed(1)}
      data-y={at.y.toFixed(1)}
      transform={`translate(${at.x} ${at.y}) scale(${squash.toFixed(3)} 1)`}
    >
      <circle class="cr-coin__body" r={COIN_PICK_R * 0.55} />
      <circle class="cr-coin__rim" r={COIN_PICK_R * 0.4} />
      <path class="cr-coin__star" d={STAR} />
    </g>
  );
}

const STAR = (() => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? 1.7 : 0.75;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(Math.cos(angle) * radius).toFixed(3)} ${(Math.sin(angle) * radius).toFixed(3)}`;
  });
  return `M${points.join("L")}Z`;
})();

interface ActorProps {
  at: Mover;
  colour: string;
  testId: string;
  /** Facing and moving cues stop when motion is reduced. */
  motion: boolean;
}

/** The robber: a small round masked figure with a satchel; a ring marks it inside the light. */
export function Robber({ at, colour, testId, motion, lit }: ActorProps & { lit: boolean }) {
  const moving = Math.hypot(at.vx, at.vy) > 1;
  const lean = motion && moving ? Math.max(-12, Math.min(12, at.vx * 0.3)) : 0;
  return (
    <g
      class="cr-robber"
      data-testid={testId}
      data-x={at.x.toFixed(2)}
      data-y={at.y.toFixed(2)}
      data-lit={lit ? "true" : "false"}
      transform={`translate(${at.x} ${at.y}) rotate(${lean})`}
    >
      <ellipse class="cr-shadow" cx="0.6" cy={ROBBER_R * 0.85} rx={ROBBER_R} ry={ROBBER_R * 0.4} />
      {lit ? <circle class="cr-lit" r={ROBBER_R + 1.8} /> : null}
      <rect class="cr-satchel" x={-ROBBER_R - 1.1} y="-0.2" width="2.6" height="3.4" rx="0.9" />
      <circle class="cr-body" r={ROBBER_R} style={{ fill: colour }} />
      <rect
        class="cr-mask"
        x={-ROBBER_R * 0.8}
        y="-1.5"
        width={ROBBER_R * 1.6}
        height="1.9"
        rx="0.9"
      />
      <circle class="cr-eye" cx="-1.05" cy="-0.55" r="0.5" />
      <circle class="cr-eye" cx="1.05" cy="-0.55" r="0.5" />
    </g>
  );
}

/** The cop: a round figure with a peaked cap and a hand lamp that points where the light goes. */
export function Cop({ at, colour, testId, cone }: ActorProps & { cone: ConeView }) {
  const lampX = Math.cos(cone.aim) * (COP_R + 0.6);
  const lampY = Math.sin(cone.aim) * (COP_R + 0.6);
  return (
    <g
      class="cr-cop"
      data-testid={testId}
      data-x={at.x.toFixed(2)}
      data-y={at.y.toFixed(2)}
      transform={`translate(${at.x} ${at.y})`}
    >
      <ellipse class="cr-shadow" cx="0.6" cy={COP_R * 0.85} rx={COP_R} ry={COP_R * 0.42} />
      <circle class="cr-body" r={COP_R} style={{ fill: colour }} />
      <path
        class="cr-cap"
        d={`M${-COP_R * 0.85} -0.4A${COP_R * 0.85} ${COP_R * 0.95} 0 0 1 ${COP_R * 0.85} -0.4Z`}
      />
      <rect class="cr-brim" x={-COP_R * 0.6} y="-0.9" width={COP_R * 1.2} height="1.2" rx="0.5" />
      <circle class="cr-eye" cx="-1.2" cy="1.1" r="0.55" />
      <circle class="cr-eye" cx="1.2" cy="1.1" r="0.55" />
      <circle class="cr-lamp" cx={lampX} cy={lampY} r="1.5" />
    </g>
  );
}

/** The flashlight wedge, soft at its far edge; the gradient id is per seat so two pictures coexist. */
export function Beam({ cone, seat, flicker }: { cone: ConeView; seat: string; flicker: boolean }) {
  const id = `cr-beam-${seat}`;
  return (
    <g class={flicker ? "cr-beam cr-beam--flicker" : "cr-beam"} data-testid={`cr-beam-${seat}`}>
      <defs>
        <radialGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          cx={cone.x}
          cy={cone.y}
          r={cone.length}
        >
          <stop offset="0" stop-color="#fff0b8" stop-opacity="0.85" />
          <stop offset="0.6" stop-color="#ffd978" stop-opacity="0.4" />
          <stop offset="1" stop-color="#ffd978" stop-opacity="0.05" />
        </radialGradient>
      </defs>
      <path class="cr-beam__wedge" d={conePath(cone)} style={{ fill: `url(#${id})` }} />
    </g>
  );
}

/** The round clock disc in the middle of the room: dark red, seconds left in big digits. */
export function ClockDisc({
  seconds,
  urgent,
  testId,
}: {
  seconds: number;
  urgent: boolean;
  testId: string;
}) {
  return (
    <g class={urgent ? "cr-clock cr-clock--urgent" : "cr-clock"} transform="translate(50 80)">
      <circle class="cr-clock__disc" r="10" />
      <circle class="cr-clock__ring" r="8.2" />
      <text class="cr-clock__digits" data-testid={testId} y="3.2" text-anchor="middle">
        {seconds}
      </text>
    </g>
  );
}
