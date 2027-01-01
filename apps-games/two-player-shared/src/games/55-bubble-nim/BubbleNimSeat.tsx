import type { NimAction, NimState } from "@web-games/two-player-core/games/55-bubble-nim";
import type { GridView } from "@web-games/two-player-core/kits/grid";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { seatName, sideText, turnText, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { bubbleCentre, COLUMNS, nimLayout } from "./geometry";
import { text } from "./messages";
import { Sheet } from "./Sheet";
import { useNimInput } from "./useNimInput";
import "./bubbleNim.css";

export type NimSeatView = GridView<NimState>;

const statusText = (props: SeatProps<NimSeatView, NimAction>): string => {
  const { view, phase, isBot, mode, seat } = props;
  if (phase === "countdown") return playText.getReady;
  if (view.winner !== null) {
    if (view.winner === seat) return fill(text.win, { name: winText(mode, seat) });
    return sideText(mode, seat, text.youPressedLast, text.pressedLast);
  }
  const mine = view.turn === seat;
  if (isBot) return mine ? playText.thinking : playText.waiting;
  if (mine) return seatText.yourMove;
  return turnText(mode, seat, view.turn);
};

/** One seat of Bubble Nim: the whole sheet upright; press, slide along a row, lift to press the run. */
export function BubbleNimSeat(props: SeatProps<NimSeatView, NimAction>) {
  const { seat, view, phase, isBot, submit, feel, size, reducedMotion, mode } = props;
  const layout = useMemo(() => nimLayout(size), [size]);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot;
  const { sink, pending } = useNimInput({ pressed: view.pressed, layout, enabled, submit });
  useSeatSink(sink);

  // One seat plays the sound and sparks for every press, whoever made it.
  const left = useRef(view.left);
  useEffect(() => {
    const before = left.current;
    left.current = view.left;
    if (seat !== "p1" || view.left >= before || view.last === null) return;
    const mid = (view.last.from + view.last.to) / 2;
    const at = bubbleCentre(layout, view.last.row, 0);
    feel.emit(view.last.to > view.last.from ? "score" : "tap", {
      seat,
      x: layout.left + (mid + 0.5) * layout.cell,
      y: at.y,
    });
  }, [seat, view, layout, feel]);

  return (
    <div
      class={`bn bn--${seat}${enabled || phase !== "playing" ? "" : " bn--waiting"}`}
      data-testid={`bn-${seat}`}
      data-turn={view.turn}
      data-left={view.left}
      data-enabled={enabled ? "true" : "false"}
    >
      <TurnPrompt
        class="bn__status"
        data-testid={`bn-status-${seat}`}
        style={{ top: `${layout.statusTop}px` }}
      >
        <span class="bn__chip" aria-hidden="true" />
        {mode === "friend" ? <span class="bn__name">{seatName(seat)}</span> : null}
        <span class="bn__say">{statusText(props)}</span>
        <span class="bn__left" data-testid={`bn-left-${seat}`}>
          {fill(text.left, { count: view.left })}
        </span>
      </TurnPrompt>
      <Sheet
        state={view}
        layout={layout}
        pending={pending}
        animate={!reducedMotion}
        testId={`bn-board-${seat}`}
      />
      {/* Touch goes through the seat zone; these buttons are the keyboard and screen reader route. */}
      <div class="bn__buttons">
        {enabled &&
          view.pressed.map((down, index) =>
            down ? null : (
              <button
                key={index}
                type="button"
                class="bn__btn"
                data-testid={`bn-btn-${seat}-${Math.floor(index / COLUMNS)}-${index % COLUMNS}`}
                aria-label={fill(text.press, {
                  row: Math.floor(index / COLUMNS) + 1,
                  bubble: (index % COLUMNS) + 1,
                })}
                style={{
                  left: `${layout.left + (index % COLUMNS) * layout.cell}px`,
                  top: `${layout.sheetTop + Math.floor(index / COLUMNS) * layout.cell}px`,
                  width: `${layout.cell}px`,
                  height: `${layout.cell}px`,
                }}
                onClick={() => {
                  const row = Math.floor(index / COLUMNS);
                  const column = index % COLUMNS;
                  submit({ row, from: column, to: column });
                }}
              />
            ),
          )}
      </div>
    </div>
  );
}
