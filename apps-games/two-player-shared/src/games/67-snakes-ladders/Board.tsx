import type { Seat } from "@web-games/two-player-core";
import {
  BOARD_SIZE,
  LAST_SQUARE,
  squareCell,
} from "@web-games/two-player-core/games/67-snakes-ladders";
import type { Ref } from "preact";
import { useMemo } from "preact/hooks";
import { sprite } from "../../themes/sprites";
import {
  BOARD_VIEW,
  CELL,
  JUMP_ART,
  ladderShape,
  type Pt,
  snakeShape,
  tokenPoint,
} from "./geometry";
import { text } from "./messages";

/** Body colour, pattern colour and head colour for each snake, in turn: violet, green, rose. */
const SNAKE_COLOURS = [
  { body: "#8a6bd6", mark: "#d9ccff", head: "#6a4bb8" },
  { body: "#4fb477", mark: "#c8f0d6", head: "#2f8f56" },
  { body: "#e0638f", mark: "#ffd3e2", head: "#b8416c" },
] as const;

const SQUARES = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, i) => i + 1);

const line = (a: Pt, b: Pt) => ({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });

export function Cells({ labels = true }: { labels?: boolean }) {
  return (
    <g data-testid="cells">
      {SQUARES.map((square) => {
        const { col, row } = squareCell(square);
        const x = col * CELL;
        const y = (BOARD_SIZE - 1 - row) * CELL;
        const finish = square === LAST_SQUARE;
        return (
          <g key={square}>
            <rect
              x={x}
              y={y}
              width={CELL}
              height={CELL}
              class={
                finish
                  ? "sl-cell sl-cell--finish"
                  : (col + row) % 2 === 0
                    ? "sl-cell sl-cell--cream"
                    : "sl-cell sl-cell--sand"
              }
            />
            {labels && (
              <text x={x + 0.8} y={y + 4.6} class="sl-num">
                {square}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function Ladders() {
  return (
    <g data-testid="ladders">
      {JUMP_ART.filter(({ jump }) => jump.kind === "ladder").map(({ jump }) => {
        const shape = ladderShape(jump.from, jump.to);
        return (
          <g key={jump.from} class="sl-ladder" data-from={jump.from} data-to={jump.to}>
            {shape.rails.map(([a, b], i) => (
              <line key={i} {...line(a, b)} class="sl-ladder__rail" />
            ))}
            {shape.rungs.map(([a, b], i) => (
              <line key={i} {...line(a, b)} class="sl-ladder__rung" />
            ))}
          </g>
        );
      })}
    </g>
  );
}

export function Snakes() {
  const shapes = useMemo(
    () =>
      JUMP_ART.filter(({ jump }) => jump.kind === "snake").map(({ jump, index }) => ({
        jump,
        colours: SNAKE_COLOURS[index % SNAKE_COLOURS.length] ?? SNAKE_COLOURS[0],
        shape: snakeShape(jump.from, jump.to, index),
      })),
    [],
  );
  return (
    <g data-testid="snakes">
      {shapes.map(({ jump, colours, shape }) => (
        <g key={jump.from} class="sl-snake" data-from={jump.from} data-to={jump.to}>
          <path d={shape.outline} fill={colours.body} class="sl-snake__body" />
          {shape.diamonds.map((d, i) => (
            <rect
              key={i}
              x={d.at.x - d.size}
              y={d.at.y - d.size}
              width={d.size * 2}
              height={d.size * 2}
              fill={colours.mark}
              transform={`rotate(45 ${d.at.x} ${d.at.y})`}
            />
          ))}
          <g transform={`translate(${shape.head.x} ${shape.head.y}) rotate(${shape.headAngle})`}>
            <ellipse rx="2.9" ry="2.3" fill={colours.head} class="sl-snake__head" />
            <circle cx="0.8" cy="-1.1" r="0.7" class="sl-snake__eye" />
            <circle cx="0.8" cy="1.1" r="0.7" class="sl-snake__eye" />
            <path d="M 2.7 0 l 1.8 -0.7 m -1.8 0.7 l 1.8 0.7" class="sl-snake__tongue" />
          </g>
        </g>
      ))}
    </g>
  );
}

export interface BoardProps {
  /** The square each token is drawn on (it lags the real square while a token hops). */
  shown: Readonly<Record<Seat, number>>;
  you: Seat;
  /** Draws the hop and slide with a transition. False for reduced motion. */
  animate: boolean;
  svgRef?: Ref<SVGSVGElement>;
}

function Token({
  seat,
  square,
  animate,
  mine,
}: {
  seat: Seat;
  square: number;
  animate: boolean;
  mine: boolean;
}) {
  const picture = sprite("67-snakes-ladders", seat);
  const p = tokenPoint(seat, square);
  return (
    <g
      class={`sl-token sl-token--${seat}${mine ? " sl-token--mine" : ""}${animate ? " sl-token--animate" : ""}`}
      style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
      data-testid={`token-${seat}`}
      data-square={square}
    >
      <circle r="3.1" class="sl-token__rim" />
      <circle r="2.1" class="sl-token__core" />
      <circle cx="-0.7" cy="-0.8" r="0.6" class="sl-token__shine" />
      {picture && (
        <image href={picture} x={-3.6} y={-3.6} width={7.2} height={7.2} pointer-events="none" />
      )}
    </g>
  );
}

/** The whole board upright in the seat's frame: cells, ladders, snakes and the two tokens. */
export function Board({ shown, you, animate, svgRef }: BoardProps) {
  const rival: Seat = you === "p1" ? "p2" : "p1";
  return (
    <svg
      ref={svgRef ?? null}
      class="sl-board"
      viewBox={`0 0 ${BOARD_VIEW.width} ${BOARD_VIEW.height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={text.board}
      data-testid="board"
    >
      <Cells />
      <rect x="0.5" y="0.5" width="99" height="99" rx="1" class="sl-frame" />
      <Ladders />
      <Snakes />
      <text x="1" y="105" class="sl-start">
        {text.start}
      </text>
      <Token seat={rival} square={shown[rival]} animate={animate} mine={false} />
      <Token seat={you} square={shown[you]} animate={animate} mine />
    </svg>
  );
}
