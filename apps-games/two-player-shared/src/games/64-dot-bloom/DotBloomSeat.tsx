import type { BloomAction, BloomView } from "@web-games/two-player-core/games/64-dot-bloom";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { seatName, turnText, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { Board } from "./Board";
import { bloomLayout, boardIndex, cellCentre, SIZE } from "./geometry";
import { text } from "./messages";
import { useBloomInput } from "./useBloomInput";
import { useBloomReplay } from "./useBloomReplay";
import "./dotBloom.css";

const statusText = (props: SeatProps<BloomView, BloomAction>, busy: boolean): string => {
  const { view, phase, isBot, mode, seat } = props;
  if (phase === "countdown") return playText.getReady;
  if (busy) return text.blooming;
  if (view.winner === "draw") return seatText.draw;
  if (view.winner !== null) {
    return fill(text.win, { name: winText(mode, view.winner) });
  }
  const mine = view.turn === seat;
  if (isBot) return mine ? playText.thinking : playText.waiting;
  if (mine) return text.tapCell;
  return turnText(mode, seat, view.turn);
};

/** One seat of Dot Bloom: the whole board upright; tap your own cell to add a petal. */
export function DotBloomSeat(props: SeatProps<BloomView, BloomAction>) {
  const { seat, view, phase, isBot, submit, feel, size, reducedMotion, mode } = props;
  const flipped = props.online === true && seat === "p2";
  const layout = useMemo(() => bloomLayout(size, flipped), [size, flipped]);
  const replay = useBloomReplay(view, reducedMotion);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot && !replay.busy;
  const own = useMemo(
    () => new Set(view.owner.flatMap((owner, cell) => (owner === seat ? [cell] : []))),
    [view.owner, seat],
  );
  const { sink, refused } = useBloomInput({
    layout,
    own,
    enabled,
    submit,
    onRefused: (cell) => {
      const at = cellCentre(layout, cell);
      feel.emit("miss", { seat, x: at.x, y: at.y });
    },
  });
  useSeatSink(sink);

  // One seat plays the sound and sparks for every tap and every wave, whoever made it.
  const moves = useRef(view.moves);
  useEffect(() => {
    const before = moves.current;
    moves.current = view.moves;
    if (seat !== "p1" || view.moves <= before || view.last === null) return;
    const at = cellCentre(layout, view.last);
    feel.emit(view.waves.length > 0 ? "hit" : "tap", { seat, x: at.x, y: at.y });
  }, [seat, view, layout, feel]);
  const wave = useRef<number | null>(null);
  useEffect(() => {
    const before = wave.current;
    wave.current = replay.wave;
    const first = replay.burst[0];
    if (seat !== "p1" || replay.wave === null || replay.wave === before || replay.wave === 0)
      return;
    if (first === undefined) return;
    const at = cellCentre(layout, first);
    feel.emit("hit", { seat, x: at.x, y: at.y });
  }, [seat, replay.wave, replay.burst, layout, feel]);

  const cells = (who: "p1" | "p2"): number =>
    replay.picture.owner.filter((owner) => owner === who).length;
  const mover = view.turn === "p1" ? "p2" : "p1";
  return (
    <div
      class={`bd bd--${seat}${enabled || phase !== "playing" || replay.busy ? "" : " bd--waiting"}`}
      data-testid={`bd-${seat}`}
      data-turn={view.turn}
      data-moves={view.moves}
      data-busy={replay.busy ? "true" : "false"}
      data-enabled={enabled ? "true" : "false"}
    >
      <TurnPrompt
        class="bd__status"
        data-testid={`bd-status-${seat}`}
        style={{ top: `${layout.statusTop}px` }}
      >
        <span class="bd__chip" aria-hidden="true" />
        {mode === "friend" ? <span class="bd__name">{seatName(seat)}</span> : null}
        <span class="bd__say">{statusText(props, replay.busy)}</span>
        <span class="bd__count" data-testid={`bd-count-${seat}`}>
          {fill(text.cells, { own: cells(seat), other: cells(seat === "p1" ? "p2" : "p1") })}
        </span>
      </TurnPrompt>
      <Board
        picture={replay.picture}
        layout={layout}
        tappable={enabled ? own : new Set()}
        burst={replay.burst}
        mover={mover}
        last={view.last}
        refused={refused}
        animate={!reducedMotion}
        testId={`bd-board-${seat}`}
      />
      {/* Touch goes through the seat zone; these buttons are the keyboard and screen reader route. */}
      <div class="bd__buttons">
        {enabled &&
          [...own].map((cell) => {
            const index = boardIndex(layout, cell);
            return (
              <button
                key={cell}
                type="button"
                class="bd__btn"
                data-testid={`bd-btn-${seat}-${cell}`}
                aria-label={fill(text.addPetal, {
                  row: Math.floor(index / SIZE) + 1,
                  column: (index % SIZE) + 1,
                })}
                style={{
                  left: `${layout.left + (index % SIZE) * layout.cell}px`,
                  top: `${layout.boardTop + Math.floor(index / SIZE) * layout.cell}px`,
                  width: `${layout.cell}px`,
                  height: `${layout.cell}px`,
                }}
                onClick={() => submit({ cell })}
              />
            );
          })}
      </div>
    </div>
  );
}
