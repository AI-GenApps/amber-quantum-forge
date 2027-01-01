import type { Seat } from "@web-games/two-player-core";
import type { GomokuAction, GomokuView } from "@web-games/two-player-core/games/124-gomoku";
import { useEffect, useRef } from "preact/hooks";
import type { FullTableProps } from "../../catalog/module";
import { sideName } from "../../shell/seats";
import { Controls } from "./Controls";
import { GomokuBoard } from "./GomokuBoard";
import { useSelection } from "./select";
import { status } from "./status";
import "./gomoku.css";

/** One phone: a shared board between two sets of controls, Blue's turned to face Blue. */
export function GomokuTable(props: FullTableProps<GomokuView, GomokuAction>) {
  const { views, mode, phase, paused, feel } = props;
  const view = views.p1;
  const { selected, select, move } = useSelection(view);
  const turn = view.turn ?? "p1";
  const active = phase === "playing" && !paused && !(mode === "bot" && turn === "p2");
  const moves = useRef(view.moves);
  useEffect(() => {
    if (view.moves > moves.current) feel.emit("tap");
    moves.current = view.moves;
  }, [view.moves, feel]);
  const place = (cell: number) => {
    if (active && view.cells[cell] === 0) props.submit[turn]({ cell });
  };
  const area = (seat: Seat) => {
    const watching = mode === "bot" && seat === "p2";
    const mine = active && view.turn === seat;
    return (
      <div class={`gmk-area gmk-area--${watching ? "bot" : seat}`}>
        <Controls
          seat={seat}
          name={sideName(mode, seat)}
          status={status(view, seat, mode, phase, mine ? selected : null)}
          active={mine}
          watching={watching}
          ready={mine && selected !== null && view.cells[selected] === 0}
          turned={seat === "p2"}
          onMove={move}
          onPlace={() => selected !== null && place(selected)}
        />
        {/* Nobody sits on the bot's side, so nothing there is upside down. */}
        <div class="gmk-over">{watching ? null : props.overlay(seat)}</div>
      </div>
    );
  };
  return (
    <div
      class="gmk gmk--table"
      data-testid="gomoku-table"
      data-turn={view.turn}
      data-moves={view.moves}
    >
      {area("p2")}
      <div class="gmk-strip">{props.exit}</div>
      <div class="gmk-fit">
        <GomokuBoard
          view={view}
          mode={mode}
          selected={selected}
          disabled={!active}
          onTap={(cell) => (cell === selected ? place(cell) : select(cell))}
        />
      </div>
      {area("p1")}
    </div>
  );
}
