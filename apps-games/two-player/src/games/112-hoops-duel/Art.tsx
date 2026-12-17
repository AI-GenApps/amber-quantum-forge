import type { Seat } from "@web-games/two-player-core";
import {
  BOARD_GAP,
  BOARD_HALF,
  COURT_L,
  COURT_W,
  HOOP_BOTTOM,
  HOOP_TOP,
  type HoopsView,
  MID_Y,
  PLAYER_R,
  type PlayerView,
  RING_R,
} from "@web-games/two-player-core/games/112-hoops-duel";
import { liftedBall, SEAT_COLOUR } from "./frame";

const KEY_W = 30;
const KEY_D = 40;
const RING_LENGTH = 2 * Math.PI * (PLAYER_R + 3.4);

/** A backboard behind a ring: white board, a seat-coloured frame, an orange ring with a mesh. */
function Hoop({
  at,
  colour,
  top,
  id,
}: {
  at: { x: number; y: number };
  colour: string;
  top: boolean;
  id: string;
}) {
  const board = top ? at.y - BOARD_GAP : at.y + BOARD_GAP;
  const toward = top ? 1 : -1;
  return (
    <g data-testid={id}>
      <rect
        x={at.x - BOARD_HALF}
        y={board - 1.6}
        width={BOARD_HALF * 2}
        height="3.2"
        rx="1.2"
        class="hd-board"
        style={{ stroke: colour }}
      />
      <rect
        x={at.x - 4}
        y={board - 0.6}
        width="8"
        height="1.2"
        class="hd-board__target"
        style={{ fill: colour }}
      />
      <line x1={at.x} y1={board} x2={at.x} y2={at.y - toward * RING_R} class="hd-arm" />
      <path
        d={`M${at.x - RING_R} ${at.y} Q${at.x} ${at.y + toward * RING_R * 1.5} ${at.x + RING_R} ${at.y}M${at.x - RING_R * 0.55} ${at.y} L${at.x - 1.4} ${at.y + toward * RING_R * 1.05}M${at.x + RING_R * 0.55} ${at.y} L${at.x + 1.4} ${at.y + toward * RING_R * 1.05}`}
        class="hd-mesh"
      />
      <circle cx={at.x} cy={at.y} r={RING_R} class="hd-ring" />
    </g>
  );
}

/**
 * A deep navy court seen from above: a lighter centre circle, chalk lines, a brighter painted key
 * at each end and the two hoops. The top hoop is the one this seat shoots at, framed in the rival's
 * colour; the bottom one is its own.
 */
export function Court({ seat }: { seat: Seat }) {
  const rival = seat === "p1" ? "p2" : "p1";
  return (
    <g data-testid="court">
      <rect x="-300" y="-300" width="700" height="900" class="hd-surround" />
      <rect x="-3" y="-3" width={COURT_W + 6} height={COURT_L + 6} rx="6" class="hd-frame" />
      <rect x="0" y="0" width={COURT_W} height={COURT_L} rx="3" class="hd-floor" />
      <rect x={(COURT_W - KEY_W) / 2} y="0" width={KEY_W} height={KEY_D} class="hd-key" />
      <rect
        x={(COURT_W - KEY_W) / 2}
        y={COURT_L - KEY_D}
        width={KEY_W}
        height={KEY_D}
        class="hd-key"
      />
      <circle cx={COURT_W / 2} cy={MID_Y} r="17" class="hd-centre" />
      <g class="hd-chalk">
        <rect x="1.2" y="1.2" width={COURT_W - 2.4} height={COURT_L - 2.4} rx="2" />
        <line x1="1.2" y1={MID_Y} x2={COURT_W - 1.2} y2={MID_Y} />
        <circle cx={COURT_W / 2} cy={MID_Y} r="17" />
        <rect x={(COURT_W - KEY_W) / 2} y="1.2" width={KEY_W} height={KEY_D} />
        <rect x={(COURT_W - KEY_W) / 2} y={COURT_L - 1.2 - KEY_D} width={KEY_W} height={KEY_D} />
        <path d={`M${COURT_W / 2 - 15} ${KEY_D} A15 15 0 0 0 ${COURT_W / 2 + 15} ${KEY_D}`} />
        <path
          d={`M${COURT_W / 2 - 15} ${COURT_L - KEY_D} A15 15 0 0 1 ${COURT_W / 2 + 15} ${COURT_L - KEY_D}`}
        />
      </g>
      <Hoop at={HOOP_TOP} colour={SEAT_COLOUR[rival]} top id="hoop-target" />
      <Hoop at={HOOP_BOTTOM} colour={SEAT_COLOUR[seat]} top={false} id="hoop-own" />
    </g>
  );
}

/**
 * A player from above: two shoulder bumps in the seat colour and a round head. `faces` is -1 for a
 * player who heads up the picture (its own hoop is the far one), 1 for one that heads down.
 * Carrying shows a ring that empties with the shot clock (own seat) and a pulse.
 */
export function Player({
  player,
  tone,
  faces,
  clock,
  pulse,
  testId,
}: {
  player: PlayerView;
  tone: Seat;
  faces: 1 | -1;
  /** Fraction of the shot clock left, or null for no ring. */
  clock: number | null;
  pulse: boolean;
  testId: string;
}) {
  return (
    <g
      transform={`translate(${player.x.toFixed(2)} ${player.y.toFixed(2)})`}
      data-testid={testId}
      data-x={player.x.toFixed(2)}
      data-y={player.y.toFixed(2)}
      data-carrying={player.carrying ? "true" : "false"}
    >
      <ellipse cx="0.8" cy="1.6" rx={PLAYER_R + 1} ry={PLAYER_R * 0.8} class="hd-shadow" />
      {clock !== null ? (
        <circle
          r={PLAYER_R + 3.4}
          class={pulse ? "hd-clock hd-clock--pulse" : "hd-clock"}
          data-testid={`${testId}-clock`}
          data-left={clock.toFixed(2)}
          stroke-dasharray={`${(RING_LENGTH * clock).toFixed(2)} ${RING_LENGTH.toFixed(2)}`}
          transform="rotate(-90)"
        />
      ) : null}
      <g transform={faces === 1 ? "rotate(180)" : undefined}>
        <rect
          x={-PLAYER_R}
          y="-3.6"
          width={PLAYER_R * 2}
          height="8.6"
          rx="4.3"
          class={`hd-body hd-body--${tone}`}
        />
        <rect x={-PLAYER_R + 1.4} y="-2.4" width="2.6" height="6" rx="1.3" class="hd-body__shine" />
        <circle cx="0" cy="-0.6" r="4.6" class="hd-head" />
        <path
          d="M-4.4 -1.2 A4.6 4.6 0 0 1 4.4 -1.2 Q0 -3.4 -4.4 -1.2Z"
          class={`hd-hair hd-hair--${tone}`}
        />
      </g>
    </g>
  );
}

/** The ball: a shadow on the floor that spreads with height, and an orange ball with seam lines lifted above it. */
export function Ball({ ball, spin }: { ball: HoopsView["ball"]; spin: boolean }) {
  const up = liftedBall(ball);
  const height = Math.max(0, ball.z);
  const radius = 3.4 + Math.min(height, 40) * 0.025;
  const angle = spin ? ((ball.x + ball.y) * 7) % 360 : 0;
  return (
    <g
      data-testid="ball"
      data-x={ball.x.toFixed(2)}
      data-y={ball.y.toFixed(2)}
      data-z={height.toFixed(2)}
      data-flight={ball.inFlight ? "true" : "false"}
      data-holder={ball.holder ?? ""}
    >
      <ellipse
        cx={ball.x + 0.6}
        cy={ball.y + 0.8}
        rx={3 + Math.min(height, 40) * 0.07}
        ry={2.4 + Math.min(height, 40) * 0.055}
        class="hd-ballshadow"
        style={{ opacity: Math.max(0.16, 0.42 - height * 0.006) }}
      />
      <g transform={`translate(${up.x.toFixed(2)} ${up.y.toFixed(2)})`}>
        <circle r={radius} class="hd-ball" />
        <g transform={`rotate(${angle.toFixed(1)})`} class="hd-seams">
          <path d={`M${-radius} 0 H${radius}M0 ${-radius} V${radius}`} />
          <path
            d={`M${-radius * 0.72} ${-radius * 0.7} Q${-radius * 0.2} 0 ${-radius * 0.72} ${radius * 0.7}M${radius * 0.72} ${-radius * 0.7} Q${radius * 0.2} 0 ${radius * 0.72} ${radius * 0.7}`}
          />
        </g>
        <circle r={radius} class="hd-ball__rim" />
        <circle cx={-radius * 0.35} cy={-radius * 0.4} r={radius * 0.22} class="hd-ball__shine" />
      </g>
    </g>
  );
}
