import type { GestureSink } from "@web-games/two-player-core";
import type { FourAction, FourView } from "@web-games/two-player-core/games/103-four-in-a-row";
import { cellAt } from "@web-games/two-player-core/kits/grid";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { seatName, turnText, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { FourBoard } from "./FourBoard";
import { cellCentre, columnAt, fourLayout } from "./layout";
import { text } from "./messages";
import "./fourInARow.css";

const statusText = (props: SeatProps<FourView, FourAction>, mine: boolean): string => {
  const { view, phase, isBot, mode, seat } = props;
  if (phase === "countdown") return playText.getReady;
  if (view.winner === "draw") return text.full;
  if (view.winner !== null) {
    return view.winner === seat ? text.four : winText(mode, view.winner);
  }
  if (isBot) return mine ? playText.thinking : playText.waiting;
  if (mine) return text.slide;
  return turnText(mode, seat, view.turn);
};

/** One seat of Four in a Row: the whole grid upright, with the press, slide and release drop. */
export function FourSeat(props: SeatProps<FourView, FourAction>) {
  const { seat, view, phase, isBot, submit, feel, size, reducedMotion, mode } = props;
  const layout = useMemo(() => fourLayout(size), [size]);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot;
  const [ghost, setGhost] = useState<number | null>(null);
  const open = useRef<readonly number[]>([]);
  open.current = Array.from({ length: view.board.width }, (_, x) => x).filter(
    (x) => cellAt(view.board, { x, y: 0 }) === null,
  );

  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    return {
      down(id, point) {
        if (finger !== null) return;
        finger = id;
        setGhost(columnAt(layout, point));
      },
      move(id, point) {
        if (id === finger) setGhost(columnAt(layout, point));
      },
      up(id, point) {
        if (id !== finger) return;
        finger = null;
        setGhost(null);
        const column = columnAt(layout, point);
        if (column !== null && open.current.includes(column)) submit({ column });
      },
      cancel(id) {
        if (id !== finger) return;
        finger = null;
        setGhost(null);
      },
    };
  }, [enabled, layout, submit]);
  useSeatSink(sink);
  useEffect(() => {
    if (!enabled) setGhost(null);
  }, [enabled]);

  // One seat plays the sound and sparks for every disc, whoever dropped it.
  const moves = useRef(view.moves);
  useEffect(() => {
    const before = moves.current;
    moves.current = view.moves;
    if (seat !== "p1" || view.moves <= before || view.last === null) return;
    const mover = cellAt(view.board, view.last);
    if (mover === null) return;
    const at = cellCentre(layout, view.last.x, view.last.y);
    feel.emit("tap", { seat: mover, x: at.x, y: at.y });
  }, [seat, view, layout, feel]);

  return (
    <div
      class={`fiar fiar--${seat}${enabled || phase !== "playing" ? "" : " fiar--waiting"}`}
      data-testid={`fiar-${seat}`}
      data-turn={view.turn}
      data-moves={view.moves}
      data-enabled={enabled ? "true" : "false"}
    >
      <TurnPrompt
        class="fiar__status"
        data-testid={`fiar-status-${seat}`}
        style={{ top: `${layout.statusTop}px` }}
      >
        <span class="fiar__chip" aria-hidden="true" />
        {mode === "friend" ? <span class="fiar__name">{seatName(seat)}</span> : null}
        <span class="fiar__say">{statusText(props, mine)}</span>
      </TurnPrompt>
      <FourBoard
        view={view}
        layout={layout}
        seat={seat}
        ghost={ghost}
        arrows={enabled && ghost === null}
        animate={!reducedMotion}
        testId={`fiar-board-${seat}`}
      />
      {/* Touch goes through the seat zone; these buttons are the keyboard and screen reader route. */}
      <div class="fiar__columns">
        {Array.from({ length: view.board.width }, (_, x) => (
          <button
            key={x}
            type="button"
            class="fiar__col"
            data-testid={`fiar-col-${seat}-${x}`}
            aria-label={fill(text.drop, { column: x + 1 })}
            disabled={!enabled || !open.current.includes(x)}
            style={{
              left: `${layout.left + x * layout.cell}px`,
              top: `${layout.ghostTop}px`,
              width: `${layout.cell}px`,
              height: `${layout.boardTop - layout.ghostTop + view.board.height * layout.cell}px`,
            }}
            onClick={() => submit({ column: x })}
          />
        ))}
      </div>
    </div>
  );
}
