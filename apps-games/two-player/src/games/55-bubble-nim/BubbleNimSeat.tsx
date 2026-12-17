import type { NimAction, NimState } from "@web-games/two-player-core/games/55-bubble-nim";
import type { GridView } from "@web-games/two-player-core/kits/grid";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { sideName } from "../../shell/SeatOverlay";
import { bubbleCentre, COLUMNS, nimLayout } from "./geometry";
import { Sheet } from "./Sheet";
import { useNimInput } from "./useNimInput";
import "./bubbleNim.css";

export type NimSeatView = GridView<NimState>;

const statusText = (props: SeatProps<NimSeatView, NimAction>): string => {
  const { view, phase, isBot, mode, seat } = props;
  if (phase === "countdown") return "Get ready";
  if (view.winner !== null) {
    if (view.winner === seat) return "You win!";
    return mode === "bot" && seat === "p2" ? "Bot pressed the last" : "You pressed the last";
  }
  const mine = view.turn === seat;
  if (isBot) return mine ? "Thinking..." : "Waiting";
  if (mine) return "Your move";
  return mode === "bot" ? "Bot's turn" : "Their turn";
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

  const label = sideName(mode, seat);
  return (
    <div
      class={`bn bn--${seat}${enabled || phase !== "playing" ? "" : " bn--waiting"}`}
      data-testid={`bn-${seat}`}
      data-turn={view.turn}
      data-left={view.left}
      data-enabled={enabled ? "true" : "false"}
    >
      <p
        class="bn__status"
        data-testid={`bn-status-${seat}`}
        style={{ top: `${layout.statusTop}px` }}
      >
        <span class="bn__chip" aria-hidden="true" />
        <span class="bn__name">{label}</span>
        <span class="bn__say">{statusText(props)}</span>
        <span class="bn__left" data-testid={`bn-left-${seat}`}>
          {view.left} left
        </span>
      </p>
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
                aria-label={`Press row ${Math.floor(index / COLUMNS) + 1}, bubble ${(index % COLUMNS) + 1}`}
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
