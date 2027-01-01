import type { Seat } from "@web-games/two-player-core";
import type { SuperView } from "@web-games/two-player-core/games/9-super-tic-tac-toe";
import { boardCentre, boardOrigin, type CellRef, cellCentre, type SuperLayout } from "./layout";
import { MARK_COLOUR, Mark } from "./Marks";
import { text } from "./messages";

export interface SuperBoardProps {
  layout: SuperLayout;
  view: SuperView;
  /** The seat this copy belongs to. */
  seat: Seat;
  /** The cell under the finger, if one is down. */
  aim: { readonly at: CellRef | null; readonly legal: boolean } | null;
  testId: string;
}

const bars = (layout: SuperLayout): number[] =>
  [0, 1].map((i) => (i + 1) * layout.board + i * layout.gap);

/** The whole 9 by 9 grid of one seat: tiles, marks, big marks for won boards, frames and the win sweep. */
export function SuperBoard({ layout, view, seat, aim, testId }: SuperBoardProps) {
  const { cell, board, gap, side } = layout;
  const playing = view.winner === null;
  const mover = view.turn;
  const boards = Array.from({ length: 9 }, (_, b) => b);
  return (
    <svg
      class="sttt-board"
      data-testid={testId}
      width={side}
      height={side}
      viewBox={`0 0 ${side} ${side}`}
      style={{ left: `${layout.left}px`, top: `${layout.top}px` }}
      role="img"
      aria-label={seat === "p1" ? text.gridRed : text.gridBlue}
    >
      {bars(layout).flatMap((at) => [
        <rect
          key={`v${at}`}
          class="sttt-bar"
          x={at}
          y={0}
          width={gap}
          height={side}
          rx={gap / 2}
        />,
        <rect
          key={`h${at}`}
          class="sttt-bar"
          x={0}
          y={at}
          width={side}
          height={gap}
          rx={gap / 2}
        />,
      ])}
      {boards.map((b) => {
        const owner = view.owners[b] ?? null;
        const open = owner === null;
        const forced = playing && view.forced === b;
        const free = playing && view.forced === null && open;
        const dim = playing && view.forced !== null && !forced && open;
        const o = boardOrigin(layout, b);
        const lastHere = view.last?.board === b ? view.last.cell : -1;
        return (
          <g
            key={b}
            class={`sttt-small${dim ? " sttt-small--dim" : ""}`}
            data-testid={`${testId}-board-${b}`}
            data-owner={owner ?? "open"}
            data-forced={forced ? "true" : "false"}
            transform={`translate(${o.x} ${o.y})`}
          >
            <rect class="sttt-tile" width={board} height={board} rx={cell * 0.28} />
            <path
              class="sttt-rule"
              d={`M${cell} ${cell * 0.25}V${board - cell * 0.25}M${cell * 2} ${cell * 0.25}V${board - cell * 0.25}M${cell * 0.25} ${cell}H${board - cell * 0.25}M${cell * 0.25} ${cell * 2}H${board - cell * 0.25}`}
            />
            <g opacity={open ? 1 : 0.28}>
              {Array.from({ length: 9 }, (_, i) => {
                const mark = view.cells[b * 9 + i] ?? null;
                const p = cellCentre(layout, b, i);
                return (
                  <g key={i} data-testid={`${testId}-cell-${b}-${i}`} data-mark={mark ?? "empty"}>
                    {mark === null ? null : (
                      <Mark
                        seat={mark}
                        cx={p.x - o.x}
                        cy={p.y - o.y}
                        size={cell}
                        class={lastHere === i ? "sttt-mark--new" : ""}
                      />
                    )}
                  </g>
                );
              })}
            </g>
            {owner === "p1" || owner === "p2" ? (
              <>
                <rect
                  class={`sttt-won sttt-won--${owner}`}
                  width={board}
                  height={board}
                  rx={cell * 0.28}
                />
                <Mark
                  seat={owner}
                  cx={board / 2}
                  cy={board / 2}
                  size={board * 0.9}
                  class="sttt-big"
                />
              </>
            ) : null}
            {owner === "none" ? (
              <rect
                class="sttt-flat"
                x={cell * 0.2}
                y={cell * 0.2}
                width={board - cell * 0.4}
                height={board - cell * 0.4}
                rx={cell * 0.2}
              />
            ) : null}
            {forced || free ? (
              <g class={`sttt-frame${forced ? " sttt-frame--forced" : ""}`} pointer-events="none">
                <rect
                  x={-gap * 0.4}
                  y={-gap * 0.4}
                  width={board + gap * 0.8}
                  height={board + gap * 0.8}
                  rx={cell * 0.34}
                  class="sttt-frame__outer"
                />
                <rect
                  x={gap * 0.15}
                  y={gap * 0.15}
                  width={board - gap * 0.3}
                  height={board - gap * 0.3}
                  rx={cell * 0.26}
                  class="sttt-frame__inner"
                  stroke={MARK_COLOUR[mover]}
                />
              </g>
            ) : null}
          </g>
        );
      })}
      {view.line ? (
        <line
          class="sttt-sweep"
          data-testid={`${testId}-sweep`}
          x1={boardCentre(layout, view.line[0]).x}
          y1={boardCentre(layout, view.line[0]).y}
          x2={boardCentre(layout, view.line[2]).x}
          y2={boardCentre(layout, view.line[2]).y}
          stroke-width={board * 0.14}
        />
      ) : null}
      {aim?.at ? (
        <rect
          class={`sttt-aim${aim.legal ? "" : " sttt-aim--blocked"}`}
          data-testid={`${testId}-aim`}
          x={boardOrigin(layout, aim.at.board).x + (aim.at.cell % 3) * cell + 1}
          y={boardOrigin(layout, aim.at.board).y + Math.floor(aim.at.cell / 3) * cell + 1}
          width={cell - 2}
          height={cell - 2}
          rx={cell * 0.2}
          pointer-events="none"
        />
      ) : null}
    </svg>
  );
}
