import type { ChaseAction, ChaseView } from "@web-games/two-player-core/games/1-card-chase";
import { useEffect, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { ChaseBoard } from "./ChaseBoard";
import { cardHint, cardName } from "./cardArt";
import { BOARD } from "./geometry";
import { useChaseTurn } from "./useChaseTurn";
import "./cardChase.css";

const STATUS_HEIGHT = 26;

/** The side of the square board: the seat's width, unless its height is the tighter limit. */
export const boardSide = (width: number, height: number): number =>
  Math.max(180, Math.min(width - 6, height - STATUS_HEIGHT - 10));

/** The line above the board: what this seat should do, or who it waits for. */
export const statusLine = (
  view: ChaseView,
  seat: SeatProps["seat"],
  phase: SeatProps["phase"],
  isBot: boolean,
): string => {
  if (view.winner !== null) {
    if (view.winner === "draw") return "Drawn race";
    return view.winner === seat ? "Your pawns are home" : isBot ? "Bot wins" : "They win the race";
  }
  if (phase !== "playing") return "Get ready";
  if (view.turn !== seat) return isBot ? "Bot is thinking" : "Their turn";
  if (view.phase === "draw") return view.extra ? "Draw again" : "Tap the deck";
  return view.shown ? cardHint(view.shown) : "Tap the deck";
};

/** One seat's copy of the board, upright for this player; the shell turns the top copy. */
export function ChaseSeat({
  seat,
  view,
  phase,
  isBot,
  submit,
  size,
  feel,
  reducedMotion,
}: SeatProps<ChaseView, ChaseAction>) {
  const active = phase === "playing" && !isBot;
  const turn = useChaseTurn(seat, view, active, submit);
  const side = boardSide(size.width, size.height);

  // One seat plays the sound and sparks for each play, whoever made it.
  const seenLast = useRef(view.last);
  useEffect(() => {
    if (seat !== "p1" || view.last === seenLast.current) return;
    seenLast.current = view.last;
    const last = view.last;
    if (!last || last.kind === "pass") return;
    const scale = side / BOARD;
    const left = (size.width - side) / 2;
    const at = { seat, x: left + 50 * scale, y: STATUS_HEIGHT + 55 * scale };
    if (last.bumped !== null) feel.emit("hit", at);
    else if (last.to >= 45) feel.emit("score", at);
    else feel.emit("tap", at);
  }, [seat, view.last, feel, side, size.width]);

  const text = statusLine(view, seat, phase, isBot);
  return (
    <div
      class={`cc${reducedMotion ? " cc--still" : ""}${view.turn === seat ? "" : " cc--wait"}`}
      data-testid={`cc-seat-${seat}`}
      data-turn={view.turn}
      data-phase={view.phase}
      data-draws={`${view.draws.p1}:${view.draws.p2}`}
      data-mine={turn.mine ? "true" : "false"}
    >
      <p
        class="cc-status"
        data-testid={`cc-status-${seat}`}
        data-active={turn.mine ? "true" : "false"}
      >
        {text}
      </p>
      <ChaseBoard
        seat={seat}
        view={view}
        turn={turn}
        side={side}
        onDeck={() => {
          if (turn.tapDeck()) feel.emit("tap");
        }}
      />
      <p class="cc-sr" aria-live="polite">
        {view.shown ? `Card ${cardName(view.shown)}` : ""}
      </p>
    </div>
  );
}
