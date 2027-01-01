import type { MancalaAction, MancalaView } from "@web-games/two-player-core/games/58-mancala";
import { PITS } from "@web-games/two-player-core/games/58-mancala";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { TurnPrompt } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { seatName, turnText, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { mancalaLayout, pitCentre, ringCentre } from "./layout";
import { MancalaBoard } from "./MancalaBoard";
import { text } from "./messages";
import { useSowing } from "./useSowing";
import "./mancala.css";

/** The line of text above a seat's tray. */
const statusText = (
  seat: MancalaView["you"],
  view: MancalaView,
  phase: SeatProps["phase"],
  isBot: boolean,
  mode: SeatProps["mode"],
  busy: boolean,
): string => {
  if (view.winner !== null && !busy) {
    if (view.winner === "draw") return seatText.draw;
    return winText(mode, view.winner);
  }
  if (phase !== "playing") return playText.getReady;
  if (busy) return text.sowing;
  const again = view.last?.extraTurn === true && view.last.seat === view.turn;
  if (view.turn === seat) {
    if (isBot) return playText.botThinking;
    return again ? playText.goAgain : seatText.yourTurn;
  }
  return turnText(mode, seat, view.turn);
};

/** One seat of Mancala: the whole tray upright, own row nearest, own store on the right. */
export function MancalaSeat(props: SeatProps<MancalaView, MancalaAction>) {
  const { seat, view, phase, isBot, mode, submit, feel, size, reducedMotion } = props;
  const layout = useMemo(() => mancalaLayout(size), [size]);
  const { shown, busy } = useSowing(view, reducedMotion);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot && !busy;
  const playable = useMemo(() => (enabled ? shownPits(view, seat) : []), [enabled, view, seat]);

  // One seat plays the sound and sparks for every move, whoever made it.
  const lastMove = useRef(view.last);
  useEffect(() => {
    const move = view.last;
    if (move === lastMove.current) return;
    lastMove.current = move;
    if (seat !== "p1" || move === null) return;
    const end = move.path[move.path.length - 1] ?? 0;
    const at = ringCentre(layout, "p1", move.seat, end);
    feel.emit("tap", { seat: "p1", x: at.x, y: at.y });
    if (move.captured > 0) feel.emit("score", { seat: "p1", x: at.x, y: at.y });
  }, [seat, view.last, layout, feel]);

  const tap = (pit: number): void => {
    if (!enabled) return;
    submit({ pit });
  };

  return (
    <div
      class={`mancala mancala--${seat}${enabled || phase !== "playing" ? "" : " mancala--waiting"}${
        reducedMotion ? " mancala--still" : ""
      }`}
      data-testid={`mancala-${seat}`}
      data-turn={view.turn}
      data-enabled={enabled ? "true" : "false"}
      data-busy={busy ? "true" : "false"}
    >
      <TurnPrompt
        class="mancala__status"
        data-testid={`mancala-status-${seat}`}
        style={{ top: `${layout.statusTop}px` }}
      >
        <span class="mancala__chip" aria-hidden="true" />
        {mode === "friend" ? <span class="mancala__name">{seatName(seat)}</span> : null}
        <span class="mancala__say">{statusText(seat, view, phase, isBot, mode, busy)}</span>
      </TurnPrompt>
      <MancalaBoard
        online={props.online === true}
        layout={layout}
        seat={seat}
        frame={shown}
        playable={playable}
        testId={`mancala-board-${seat}`}
      />
      <div class="mancala__pits">
        {Array.from({ length: PITS }, (_, pit) => {
          const c = pitCentre(layout, "own", pit);
          const stones = view.pits[seat][pit] ?? 0;
          return (
            <button
              key={pit}
              type="button"
              class="mancala__tap"
              data-testid={`mancala-tap-${seat}-${pit}`}
              aria-label={fill(text.pit, { pit: pit + 1, stones: plural(text.stones, stones) })}
              disabled={!enabled || stones === 0}
              style={{
                left: `${c.x - layout.pitch / 2}px`,
                top: `${c.y - layout.rowH / 2}px`,
                width: `${layout.pitch}px`,
                height: `${layout.rowH}px`,
              }}
              onClick={() => tap(pit)}
            />
          );
        })}
      </div>
    </div>
  );
}

const shownPits = (view: MancalaView, seat: MancalaView["you"]): readonly number[] =>
  (view.pits[seat] ?? []).flatMap((stones, pit) => (stones > 0 ? [pit] : []));
