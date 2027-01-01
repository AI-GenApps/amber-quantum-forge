import {
  FALL_Y,
  HOVER_MAX_X,
  HOVER_MIN_X,
  HULLS,
  type Piece,
  PLATFORM_LEFT,
  PLATFORM_RIGHT,
  PLATFORM_THICKNESS,
  PLATFORM_TOP,
  type StackView,
} from "@web-games/two-player-core/games/19-critter-stack";
import { plural } from "../../i18n/format";
import { BOTTOM_Y, type StackFrame, viewBoxOf } from "./frame";
import type { StackLook } from "./look";
import { text } from "./messages";

/** Where the slide track sits below the top of the picture, in world units (under the status row). */
const TRACK_OFFSET = 20;
const DEGREES = 180 / Math.PI;
/** A piece moving faster than this (units per second) wobbles in the Wobble Stack skin. */
const MOVING = 3;

const pose = (x: number, y: number, radians: number): string =>
  `translate(${x.toFixed(3)} ${y.toFixed(3)}) rotate(${(radians * DEGREES).toFixed(2)})`;

/** The backdrop: sky, soft hills, a pale sun, and the fall line a piece must not cross. */
function Backdrop({ frame, look, scope }: { frame: StackFrame; look: StackLook; scope: string }) {
  const w = frame.width / frame.scale;
  const h = frame.height / frame.scale;
  return (
    <g data-testid="backdrop">
      <rect
        x={frame.x0 - 1}
        y={frame.y0 - 1}
        width={w + 2}
        height={h + 2}
        fill={`url(#sky-${scope})`}
      />
      <ellipse cx={frame.x0 + w * 0.12} cy={BOTTOM_Y + 4} rx={34} ry={20} fill={look.hills} />
      <ellipse
        cx={frame.x0 + w * 0.9}
        cy={BOTTOM_Y + 8}
        rx={40}
        ry={22}
        fill={look.hills}
        opacity={0.8}
      />
      <line
        x1={frame.x0}
        x2={frame.x0 + w}
        y1={FALL_Y}
        y2={FALL_Y}
        stroke={look.ink}
        stroke-width={0.5}
        stroke-dasharray="2.4 2.4"
        opacity={0.3}
      />
    </g>
  );
}

/** The platform bar: a light top edge, the body, a darker underside, a few grass tufts. */
function Platform({ look }: { look: StackLook }) {
  const width = PLATFORM_RIGHT - PLATFORM_LEFT;
  return (
    <g data-testid="platform">
      <rect
        x={PLATFORM_LEFT}
        y={PLATFORM_TOP}
        width={width}
        height={PLATFORM_THICKNESS}
        rx={1.8}
        fill={look.platformShade}
      />
      <rect
        x={PLATFORM_LEFT}
        y={PLATFORM_TOP}
        width={width}
        height={PLATFORM_THICKNESS - 1.4}
        rx={1.8}
        fill={look.platform}
      />
      <rect
        x={PLATFORM_LEFT + 1}
        y={PLATFORM_TOP}
        width={width - 2}
        height={1.2}
        rx={0.6}
        fill={look.platformTop}
      />
      {[40, 55, 70, 82].map((x) => (
        <path
          key={x}
          d={`M${x - 1} ${PLATFORM_TOP + 0.4}l1 -1.6l1 1.6`}
          fill="none"
          stroke={look.platformTop}
          stroke-width={0.5}
          stroke-linecap="round"
        />
      ))}
    </g>
  );
}

function PieceArt({ piece, look, scope }: { piece: Piece; look: StackLook; scope: string }) {
  const moving =
    Math.hypot(piece.vx, piece.vy) > MOVING || Math.abs(piece.w) * HULLS[piece.hull].reach > MOVING;
  return (
    <g
      transform={pose(piece.x, piece.y, piece.angle)}
      data-testid="piece"
      data-hull={piece.hull}
      data-owner={piece.owner}
    >
      <g class={moving ? "stack__jelly stack__jelly--moving" : "stack__jelly"}>
        <look.Art hull={piece.hull} scope={scope} />
      </g>
    </g>
  );
}

export interface StackSceneProps {
  frame: StackFrame;
  view: StackView;
  look: StackLook;
  scope: string;
  /** The colour of the seat whose turn it is, for the slide knob. */
  turnColour: string;
}

/** The whole world as one seat sees it: backdrop, platform, the tower, the hovering piece. */
export function StackScene({ frame, view, look, scope, turnColour }: StackSceneProps) {
  const hover = view.hover;
  return (
    <svg
      class="stack__scene"
      viewBox={viewBoxOf(frame)}
      preserveAspectRatio="none"
      role="img"
      aria-label={plural(text.towers[look.id as "critter" | "wobble"], view.pieces.length)}
      data-testid="scene"
    >
      <defs>
        <linearGradient id={`sky-${scope}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={look.sky[0]} />
          <stop offset="1" stop-color={look.sky[1]} />
        </linearGradient>
        {look.Defs ? <look.Defs scope={scope} /> : null}
      </defs>
      <Backdrop frame={frame} look={look} scope={scope} />
      {hover && view.phase === "turn" ? (
        <g data-testid="slide-track">
          <line
            x1={HOVER_MIN_X}
            x2={HOVER_MAX_X}
            y1={frame.y0 + TRACK_OFFSET}
            y2={frame.y0 + TRACK_OFFSET}
            stroke={look.ink}
            stroke-width={1.2}
            stroke-linecap="round"
            opacity={0.22}
          />
          <circle
            cx={hover.targetX}
            cy={frame.y0 + TRACK_OFFSET}
            r={2.1}
            fill={turnColour}
            stroke="#fff"
            stroke-width={0.6}
            data-testid="slide-knob"
            data-x={hover.targetX.toFixed(2)}
          />
          <line
            x1={hover.x}
            x2={hover.x}
            y1={hover.y + HULLS[hover.hull].reach}
            y2={FALL_Y}
            stroke={look.ink}
            stroke-width={0.5}
            stroke-dasharray="1.6 2.2"
            opacity={0.32}
          />
        </g>
      ) : null}
      <Platform look={look} />
      <g data-testid="tower" data-count={view.pieces.length}>
        {view.pieces.map((piece) => (
          <PieceArt key={piece.id} piece={piece} look={look} scope={scope} />
        ))}
      </g>
      {hover ? (
        <g
          transform={pose(hover.x, hover.y, (hover.turns * 2 * Math.PI) / 8)}
          data-testid="hover"
          data-hull={hover.hull}
          data-turns={hover.turns}
          data-x={hover.x.toFixed(2)}
        >
          <g class="stack__jelly stack__jelly--hover">
            <look.Art hull={hover.hull} scope={scope} />
          </g>
        </g>
      ) : null}
    </svg>
  );
}
