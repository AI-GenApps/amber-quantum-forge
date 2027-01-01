import type { GomokuAction, GomokuView } from "@web-games/two-player-core/games/124-gomoku";
import { useEffect, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog/module";
import { useHudText } from "../../layout/Hud";
import { Controls } from "./Controls";
import { GomokuBoard } from "./GomokuBoard";
import { useSelection } from "./select";
import { status } from "./status";
import "./gomoku.css";

/** One player's whole screen, for two phones: the board upright and that player's controls. */
export function GomokuSeat(props: SeatProps<GomokuView, GomokuAction>) {
  const { seat, view, mode, phase, isBot, submit, feel } = props;
  const { selected, select, move } = useSelection(view);
  const active = view.turn === seat && phase === "playing" && !isBot;
  const line = useHudText(status(view, seat, mode, phase, selected));
  const moves = useRef(view.moves);
  useEffect(() => {
    if (view.moves > moves.current) feel.emit("tap");
    moves.current = view.moves;
  }, [view.moves, feel]);
  const place = (cell: number) => {
    if (active && view.cells[cell] === 0) submit({ cell });
  };
  return (
    <div
      class="gmk gmk--online"
      data-testid={`gomoku-${seat}`}
      data-turn={view.turn}
      data-moves={view.moves}
      data-enabled={active ? "true" : "false"}
    >
      <div class="gmk-fit">
        <GomokuBoard
          view={view}
          mode={mode}
          selected={selected}
          disabled={!active}
          onTap={(cell) => (cell === selected ? place(cell) : select(cell))}
        />
      </div>
      <div class="gmk-area">
        <Controls
          seat={seat}
          status={line}
          active={active}
          ready={selected !== null && view.cells[selected] === 0}
          onMove={move}
          onPlace={() => selected !== null && place(selected)}
        />
      </div>
    </div>
  );
}
