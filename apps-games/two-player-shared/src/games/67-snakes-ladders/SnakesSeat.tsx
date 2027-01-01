import type { MatchMode, Seat } from "@web-games/two-player-core";
import {
  LAST_SQUARE,
  type SnakesAction,
  type SnakesMove,
  type SnakesView,
} from "@web-games/two-player-core/games/67-snakes-ladders";
import { useCallback, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { DieFace } from "../../kits/card";
import { TurnPrompt } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { sideName } from "../../shell/seats";
import { playText } from "../messages/play";
import { Board } from "./Board";
import { BOARD_VIEW, tokenPoint } from "./geometry";
import { text } from "./messages";
import { placeInSeat } from "./seatPlace";
import { useWalk } from "./useWalk";
import "./snakes.css";

const ROLL: SnakesAction = { type: "roll" };

/** What this seat's copy of the board calls the two players. */
export interface Names {
  readonly you: string;
  readonly rival: string;
}

/** "You" and "Bot" against the bot; Red and Blue between friends. */
export const namesFor = (seat: Seat, _isBot: boolean, mode: MatchMode): Names => ({
  you: sideName(mode, seat),
  rival: sideName(mode, seat === "p1" ? "p2" : "p1"),
});

export const statusText = (
  view: SnakesView,
  playing: boolean,
  walking: boolean,
  names: Names,
): string => {
  const called = (seat: Seat): string => (seat === view.you ? names.you : names.rival);
  if (view.winner !== null) {
    const who = called(view.winner);
    return who === seatText.you ? text.youReached : fill(text.reached, { name: who });
  }
  if (!playing) return playText.getReady;
  const move = view.lastMove;
  if (walking && move) {
    const jump = move.jump;
    const who = called(move.seat);
    const mine = who === seatText.you;
    const values = { name: who, roll: move.roll };
    if (!jump) return fill(mine ? text.youRolled : text.rolled, values);
    const line =
      jump.kind === "ladder"
        ? mine
          ? text.youLadder
          : text.ladder
        : mine
          ? text.youSnake
          : text.snake;
    return fill(line, { ...values, to: jump.to });
  }
  const next = called(view.turn);
  return next === seatText.you ? text.yourRoll : fill(text.rollOf, { name: next });
};

/** One seat of Snakes & Ladders: an upright board, the die and a big Roll button. */
export function SnakesSeat({
  seat,
  view,
  submit,
  feel,
  isBot,
  mode,
  phase,
  size,
  reducedMotion,
}: SeatProps<SnakesView, SnakesAction>) {
  const board = useRef<SVGSVGElement>(null);
  const latest = useRef({ seat, feel, size });
  latest.current = { seat, feel, size };

  const onJump = useCallback((move: SnakesMove) => {
    if (move.seat !== latest.current.seat || !move.jump) return;
    const now = latest.current;
    const at = placeInSeat(board.current, BOARD_VIEW, tokenPoint(now.seat, move.to), now.size);
    now.feel.emit(move.jump.kind === "ladder" ? "score" : "miss", { seat: now.seat, ...at });
  }, []);

  const walk = useWalk({
    tokens: view.tokens,
    lastMove: view.lastMove,
    rolls: view.rolls,
    reducedMotion,
    onJump,
  });

  const playing = phase === "playing";
  const live = playing && view.turn === seat && view.winner === null && !isBot && !walk.walking;
  const roll = (): void => {
    if (!live) return;
    if (submit(ROLL)) {
      feel.emit("tap", { seat, x: size.width / 2, y: size.height - 36 });
    }
  };
  const mover = view.lastMove?.seat === seat;
  const names = namesFor(seat, isBot, mode);
  const place = (square: number): string =>
    square <= 0 ? text.atStart : `${square}/${LAST_SQUARE}`;

  return (
    <div
      class={`sl-seat sl-seat--${seat}${live ? " sl-seat--live" : ""}`}
      data-testid={`snakes-${seat}`}
      data-phase={phase}
    >
      <header class="sl-head">
        <TurnPrompt class="duo-hud--inline sl-status" data-testid={`status-${seat}`}>
          {statusText(view, playing, walk.walking, names)}
        </TurnPrompt>
        <p class="sl-places" data-testid={`places-${seat}`}>
          <span class="sl-places__you">
            {names.you} {place(view.tokens[seat])}
          </span>
          <span class="sl-places__rival">
            {names.rival} {place(view.tokens[seat === "p1" ? "p2" : "p1"])}
          </span>
        </p>
      </header>
      <div class="sl-board-box">
        <Board shown={walk.shown} you={seat} animate={!reducedMotion} svgRef={board} />
      </div>
      <div class="sl-controls">
        <div
          class={`sl-die${view.lastRoll !== null && !reducedMotion ? " sl-die--tumble" : ""}`}
          key={view.rolls}
          data-testid={`die-${seat}`}
          data-roll={view.lastRoll ?? 0}
        >
          <DieFace value={view.lastRoll ?? 0} size={52} />
        </div>
        <button
          type="button"
          class={`sl-roll${mover ? " sl-roll--moved" : ""}`}
          data-testid={`roll-${seat}`}
          disabled={!live}
          onClick={roll}
        >
          {isBot ? text.botRolls : live ? text.roll : view.winner !== null ? text.done : text.wait}
        </button>
      </div>
    </div>
  );
}
