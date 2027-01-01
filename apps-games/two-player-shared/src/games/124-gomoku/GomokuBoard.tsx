import type { MatchMode, Seat } from "@web-games/two-player-core";
import type { GomokuView } from "@web-games/two-player-core/games/124-gomoku";
import { fill } from "../../i18n";
import { GridBoard } from "../../kits/grid/GridBoard";
import { sideName } from "../../shell/seats";
import { segments } from "./lines";
import { text } from "./messages";
import { Stone } from "./Stone";

const SIZE = 15;
const STARS = [3, 7, 11];
const centre = (cell: number) => ({
  x: (cell % SIZE) * 100 + 50,
  y: Math.floor(cell / SIZE) * 100 + 50,
});
const seatOf = (mark: number): Seat => (mark === 1 ? "p1" : "p2");

interface Props {
  view: GomokuView;
  mode: MatchMode;
  /** The point picked but not yet played; local to this phone. */
  selected: number | null;
  disabled: boolean;
  onTap(cell: number): void;
}

/** The lined board: stones sit where lines cross, so each grid cell is one point. */
export function GomokuBoard({ view, mode, selected, disabled, onTap }: Props) {
  const aim = selected === null ? null : centre(selected);
  const mover = view.turn;
  const said =
    view.last === null
      ? ""
      : fill(text.last, {
          name: sideName(mode, seatOf(view.cells[view.last] ?? 0)),
          row: Math.floor(view.last / SIZE) + 1,
          column: (view.last % SIZE) + 1,
        });
  return (
    <div class="gmk-board">
      <GridBoard
        board={{ width: SIZE, height: SIZE, cells: view.cells }}
        testId="gomoku"
        label={text.board}
        checker={false}
        roving
        disabled={disabled}
        onCellTap={(at) => onTap(at.y * SIZE + at.x)}
        cellLabel={(mark, at) =>
          fill(mark ? text.stone : text.empty, {
            row: at.y + 1,
            column: at.x + 1,
            name: mark ? sideName(mode, seatOf(mark)) : "",
          })
        }
        renderCell={(mark, at) => (
          <>
            <path
              class="gmk-line"
              d={`M${at.x ? 0 : 50} 50H${at.x === SIZE - 1 ? 50 : 100}M50 ${at.y ? 0 : 50}V${at.y === SIZE - 1 ? 50 : 100}`}
            />
            {STARS.includes(at.x) && STARS.includes(at.y) ? (
              <circle class="gmk-star" cx={50} cy={50} r={13} />
            ) : null}
            {mark ? (
              <g
                class={view.last === at.y * SIZE + at.x ? "gmk-new" : undefined}
                data-stone={seatOf(mark)}
              >
                <Stone seat={seatOf(mark)} />
              </g>
            ) : null}
          </>
        )}
      />
      <svg class="gmk-marks" viewBox={`0 0 ${SIZE * 100} ${SIZE * 100}`} aria-hidden="true">
        {view.last !== null && !view.line ? (
          <path
            class="gmk-last"
            data-testid="gomoku-last"
            transform={`translate(${centre(view.last).x} ${centre(view.last).y})`}
            d="M-47 -25V-47H-25M25 -47H47V-25M47 25V47H25M-25 47H-47V25"
          />
        ) : null}
        {segments(view.line ?? []).map(([from, to]) => {
          const a = centre(from);
          const b = centre(to);
          const d = `M${a.x} ${a.y}L${b.x} ${b.y}`;
          return (
            <g key={d} data-testid="gomoku-win">
              <path class="gmk-win gmk-win--edge" d={d} />
              <path class="gmk-win" d={d} />
            </g>
          );
        })}
        {aim && mover && selected !== null ? (
          <g class={`gmk-aim gmk-aim--${mover}`} data-testid="gomoku-aim" data-cell={selected}>
            <path d={`M0 ${aim.y}H${SIZE * 100}M${aim.x} 0V${SIZE * 100}`} />
            {view.cells[selected] ? null : (
              <g class="gmk-ghost" transform={`translate(${aim.x - 50} ${aim.y - 50})`}>
                <Stone seat={mover} />
              </g>
            )}
            <circle cx={aim.x} cy={aim.y} r={62} />
          </g>
        ) : null}
      </svg>
      {/* Read out as each stone lands, so a screen reader need not search the board. */}
      <p class="sr-only" aria-live="polite" data-testid="gomoku-said">
        {said}
      </p>
    </div>
  );
}
