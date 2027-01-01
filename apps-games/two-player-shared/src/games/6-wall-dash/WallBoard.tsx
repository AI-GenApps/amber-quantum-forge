import type { Seat } from "@web-games/two-player-core";
import type {
  Orient,
  WallDashView,
  WallPlacement,
} from "@web-games/two-player-core/games/6-wall-dash";
import { fill } from "../../i18n";
import { sprite } from "../../themes/sprites";
import {
  type Anchor,
  type Box,
  cellBox,
  flipAnchor,
  SIZE,
  shownCell,
  type WallLayout,
  wallBox,
} from "./layout";
import { text } from "./messages";

export interface Ghost {
  readonly orient: Orient;
  /** Where it floats, as the seat sees it. */
  readonly at: Anchor;
  readonly legal: boolean;
}

export interface WallBoardProps {
  view: WallDashView;
  /** The seat this copy is drawn for: its pawn starts at the bottom and its goal is the top row. */
  seat: Seat;
  layout: WallLayout;
  /** Core cell indexes the pawn may step to; empty when no step is on offer. */
  steps: readonly number[];
  onStep(cell: number): void;
  ghost: Ghost | null;
  animate: boolean;
  testId: string;
}

const GOAL_STRIPES = 4;

/** A small bar with a bevel: the wall art, in butter for both seats with a seat-coloured foot. */
function WallBar({
  box,
  orient,
  wall,
  fresh,
  testId,
}: {
  box: Box;
  orient: Orient;
  wall: WallPlacement;
  fresh: boolean;
  testId: string;
}) {
  const r = Math.min(box.w, box.h) / 2;
  return (
    <g
      class={`wd-wall wd-wall--${wall.seat}${fresh ? " wd-wall--new" : ""}`}
      data-testid={testId}
      data-orient={orient}
      data-row={wall.row}
      data-col={wall.col}
      data-by={wall.seat}
    >
      <rect class="wd-wall__body" x={box.x} y={box.y} width={box.w} height={box.h} rx={r} />
      <rect
        class="wd-wall__sheen"
        x={box.x + (orient === "flat" ? r : 1)}
        y={box.y + (orient === "flat" ? 1 : r)}
        width={orient === "flat" ? box.w - 2 * r : Math.max(1, box.w / 3)}
        height={orient === "flat" ? Math.max(1, box.h / 3) : box.h - 2 * r}
        rx={1}
      />
    </g>
  );
}

/** A chunky round peg with a flat top, drawn from the seat's colour. */
function Pawn({ box, owner, testId }: { box: Box; owner: Seat; testId: string }) {
  const c = box.w;
  const href = sprite("6-wall-dash", owner);
  if (href)
    return (
      <g
        class={`wd-pawn wd-pawn--${owner}`}
        data-testid={testId}
        style={{ transform: `translate(${box.x}px, ${box.y}px)` }}
      >
        <image href={href} width={c} height={c} />
      </g>
    );
  return (
    <g
      class={`wd-pawn wd-pawn--${owner}`}
      data-testid={testId}
      style={{ transform: `translate(${box.x}px, ${box.y}px)` }}
    >
      <ellipse class="wd-pawn__shadow" cx={c / 2} cy={c * 0.8} rx={c * 0.34} ry={c * 0.11} />
      <path
        class="wd-pawn__body"
        d={`M${c * 0.2} ${c * 0.78} L${c * 0.27} ${c * 0.34} L${c * 0.73} ${c * 0.34} L${c * 0.8} ${c * 0.78} Z`}
      />
      <ellipse class="wd-pawn__top" cx={c / 2} cy={c * 0.34} rx={c * 0.23} ry={c * 0.13} />
    </g>
  );
}

/** The whole board of one seat: plate, cells, goal band, walls, pawns, step rings and the ghost. */
export function WallBoard({
  view,
  seat,
  layout: l,
  steps,
  onStep,
  ghost,
  animate,
  testId,
}: WallBoardProps) {
  const rows = Array.from({ length: SIZE }, (_, i) => i);
  const last = view.last?.action;
  const freshWall = last?.kind === "wall" ? last : null;
  const goal: Box = {
    x: l.left,
    y: l.boardTop,
    w: l.board,
    h: l.cell,
  };
  const home: Box = { ...goal, y: l.boardTop + (SIZE - 1) * l.pitch };
  const stripe = goal.w / (GOAL_STRIPES * 2);
  const pawns: Seat[] = ["p1", "p2"];
  return (
    <svg
      class="wd-board"
      width={l.width}
      height={l.height}
      viewBox={`0 0 ${l.width} ${l.height}`}
      role="img"
      aria-label={text.board}
      data-testid={testId}
    >
      <rect
        class="wd-plate"
        x={l.left - 6}
        y={l.boardTop - 6}
        width={l.board + 12}
        height={l.board + 12}
        rx={12}
      />
      <rect class="wd-goal" x={goal.x - 3} y={goal.y - 3} width={goal.w + 6} height={goal.h + 6} />
      {Array.from({ length: GOAL_STRIPES }, (_, i) => (
        <rect
          key={i}
          class="wd-goal__stripe"
          x={goal.x + stripe * (2 * i + 1) - 3}
          y={goal.y - 3}
          width={stripe}
          height={goal.h + 6}
        />
      ))}
      <rect
        class={`wd-home wd-home--${seat === "p1" ? "p2" : "p1"}`}
        x={home.x - 3}
        y={home.y - 3}
        width={home.w + 6}
        height={home.h + 6}
      />
      {rows.flatMap((y) =>
        rows.map((x) => {
          const b = cellBox(l, { x, y });
          return (
            <rect
              key={`${x}-${y}`}
              class="wd-cell"
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={Math.max(3, l.cell * 0.16)}
            />
          );
        }),
      )}
      {steps.map((cell) => {
        const at = shownCell(seat, cell);
        const b = cellBox(l, at);
        // A 44 px target even when the cells are small; step targets never sit side by side.
        const hit = Math.max(b.w + l.gap, 44);
        return (
          <g key={`step-${cell}`} class="wd-step" data-testid={`${testId}-ring-${cell}`}>
            <circle class="wd-step__ring" cx={b.x + b.w / 2} cy={b.y + b.h / 2} r={b.w * 0.3} />
            {/* biome-ignore lint/a11y/useSemanticElements: svg has no button element; role and keys stand in */}
            <rect
              class="wd-step__tap"
              data-native="true"
              role="button"
              tabIndex={0}
              aria-label={fill(text.stepTo, { row: at.y + 1, column: at.x + 1 })}
              data-testid={`${testId}-step-${cell}`}
              x={b.x + b.w / 2 - hit / 2}
              y={b.y + b.h / 2 - hit / 2}
              width={hit}
              height={hit}
              onClick={() => onStep(cell)}
              onKeyDown={(event: KeyboardEvent) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onStep(cell);
                }
              }}
            />
          </g>
        );
      })}
      {view.walls.map((wall) => {
        const at = flipAnchor(seat, wall);
        const fresh =
          animate &&
          freshWall !== null &&
          freshWall.orient === wall.orient &&
          freshWall.row === wall.row &&
          freshWall.col === wall.col;
        return (
          <WallBar
            key={`${wall.orient}-${wall.row}-${wall.col}`}
            box={wallBox(l, wall.orient, at)}
            orient={wall.orient}
            wall={wall}
            fresh={fresh}
            testId={`${testId}-wall-${wall.orient}-${wall.row}-${wall.col}`}
          />
        );
      })}
      {pawns.map((owner) => (
        <Pawn
          key={owner}
          owner={owner}
          box={cellBox(l, shownCell(seat, view.pawns[owner]))}
          testId={`${testId}-pawn-${owner}`}
        />
      ))}
      {ghost ? (
        <rect
          class={`wd-ghost${ghost.legal ? "" : " wd-ghost--bad"}`}
          data-testid={`${testId}-ghost`}
          data-orient={ghost.orient}
          data-legal={ghost.legal ? "true" : "false"}
          {...(() => {
            const b = wallBox(l, ghost.orient, ghost.at);
            return { x: b.x, y: b.y, width: b.w, height: b.h, rx: Math.min(b.w, b.h) / 2 };
          })()}
        />
      ) : null}
    </svg>
  );
}
