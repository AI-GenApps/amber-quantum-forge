import {
  BOARD_SIZE,
  type TicTacToeAction,
  type TicTacToeState,
} from "@web-games/two-player-core/games/33-tic-tac-toe";
import type { Coord, GridView } from "@web-games/two-player-core/kits/grid";
import { useEffect, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { type CellHighlight, GridBoard } from "../../kits/grid";
import { TurnPrompt } from "../../layout";
import { seatName, turnText } from "../../shell/seats";
import { MarkGlyph } from "./MarkGlyph";
import "./ticTacToe.css";
import { fill } from "../../i18n";
import { sideText } from "../../shell/seats";
import { text } from "./messages";

export type TicTacToeView = GridView<TicTacToeState>;

const HEADER = 28;
const GAP = 10;
const SIDE_PAD = 32;

/** The side of the square board: the seat's width, unless its height is the tighter limit. */
const boardSide = (width: number, height: number): number =>
  Math.max(150, Math.min(width - SIDE_PAD, height - HEADER - GAP - 12));

/** The line of text above a seat's board. */
const statusText = (
  seat: TicTacToeView["you"],
  view: TicTacToeView,
  phase: SeatProps["phase"],
  isBot: boolean,
  mode: SeatProps["mode"],
): string => {
  if (view.winner !== null) {
    if (view.winner === "draw") return text.drawRound;
    return sideText(mode, view.winner, text.youWinRound, text.winsRound);
  }
  if (phase !== "playing") return text.getReady;
  if (view.turn === seat && isBot) return text.botThinking;
  if (isBot) return text.botWaits;
  return turnText(mode, seat, view.turn);
};

/** One seat's copy of the board. The split screen turns the top copy, so both read upright. */
export function TicTacToeSeat({
  seat,
  view,
  phase,
  isBot,
  mode,
  submit,
  size,
  feel,
  reducedMotion,
}: SeatProps<TicTacToeView, TicTacToeAction>) {
  const [occupied, setOccupied] = useState<number | null>(null);
  const mine = phase === "playing" && view.winner === null && view.turn === seat && !isBot;
  const side = boardSide(size.width, size.height);

  useEffect(() => {
    if (occupied === null) return undefined;
    const timer = setTimeout(() => setOccupied(null), 300);
    return () => clearTimeout(timer);
  }, [occupied]);

  const onCellTap = (at: Coord): void => {
    if (!mine) return;
    const cell = at.y * BOARD_SIZE + at.x;
    if (view.board.cells[cell] !== null) {
      setOccupied(cell);
      feel.emit("miss");
      return;
    }
    if (!submit({ cell })) return;
    const top = (size.height - side) / 2;
    feel.emit("tap", {
      seat,
      x: (size.width - side) / 2 + ((at.x + 0.5) * side) / BOARD_SIZE,
      y: top + ((at.y + 0.5) * side) / BOARD_SIZE,
    });
  };

  const line = new Set(view.line ?? []);
  const win: CellHighlight[] = (view.line ?? []).map((cell) => ({
    at: { x: cell % BOARD_SIZE, y: Math.floor(cell / BOARD_SIZE) },
    kind: "win",
  }));
  const status = statusText(seat, view, phase, isBot, mode);

  return (
    <div
      class={`ttt-seat${reducedMotion ? " ttt-seat--still" : ""}`}
      data-testid={`ttt-seat-${seat}`}
      data-turn={view.turn}
      data-mine={mine ? "true" : "false"}
    >
      <TurnPrompt
        class="duo-hud--inline ttt-status"
        data-testid={`ttt-status-${seat}`}
        data-active={mine ? "true" : "false"}
      >
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <MarkGlyph seat={seat} />
        </svg>
        {status}
      </TurnPrompt>
      <div
        class={`ttt-board${mine ? "" : " ttt-board--waiting"}`}
        style={{ width: `${side}px`, height: `${side}px` }}
      >
        <GridBoard
          board={view.board}
          testId={`board-${seat}`}
          label={fill(text.board, { name: seatName(seat) })}
          checker={false}
          disabled={!mine}
          tappable="all"
          onCellTap={onCellTap}
          highlights={win}
          cellLabel={(mark, at) =>
            fill(mark === null ? text.empty : mark === "p1" ? text.cross : text.ring, {
              row: at.y + 1,
              column: at.x + 1,
            })
          }
          renderCell={(mark, at) => {
            if (mark === null) return null;
            const cell = at.y * BOARD_SIZE + at.x;
            const extra = `${line.has(cell) ? "ttt-mark--win" : ""} ${occupied === cell ? "ttt-mark--occupied" : ""}`;
            return <MarkGlyph seat={mark} className={extra} />;
          }}
        />
      </div>
    </div>
  );
}
