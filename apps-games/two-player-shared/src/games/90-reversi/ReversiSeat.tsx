import { otherSeat, type Seat } from "@web-games/two-player-core";
import type { ReversiAction, ReversiView } from "@web-games/two-player-core/games/90-reversi";
import type { Coord } from "@web-games/two-player-core/kits/grid";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { type CellHighlight, GridBoard } from "../../kits/grid";
import { TurnPrompt } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { boardViewer, opponentName, sideText, turnText, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { DiscFace, FlipDisc } from "./Disc";
import { text } from "./messages";
import "./reversi.css";

const SIZE = 8;
const HEAD = 28;
const GAP = 8;
const EDGE = 16;
const SIDE_PAD = 24;
/** Corner squares: taking one earns the bigger spark. */
const CORNERS: readonly number[] = [0, SIZE - 1, SIZE * (SIZE - 1), SIZE * SIZE - 1];
/** Pause between one disc and the next in the flip wave, in ms. */
const WAVE_MS = 70;

/** The side of the square board: the seat's width, unless its height is the tighter limit. */
export const boardSide = (width: number, height: number): number =>
  Math.max(160, Math.min(width - SIDE_PAD, height - HEAD - GAP - EDGE));

const cellOf = (at: Coord): number => at.y * SIZE + at.x;
const coordOf = (cell: number): Coord => ({ x: cell % SIZE, y: Math.floor(cell / SIZE) });
const wave = (from: number, to: number): number => {
  const a = coordOf(from);
  const b = coordOf(to);
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
};

/** The line above a seat's board. */
export const statusText = (
  props: Pick<SeatProps<ReversiView, ReversiAction>, "seat" | "view" | "phase" | "isBot" | "mode">,
): string => {
  const { seat, view, phase, isBot, mode } = props;
  if (view.winner === "draw") return text.level;
  if (view.winner !== null) {
    if (view.winner === seat) return sideText(mode, seat, text.moreYou, text.more);
    return winText(mode, view.winner);
  }
  if (phase !== "playing") return playText.getReady;
  if (view.passed !== null) {
    return view.passed === seat
      ? text.passing
      : fill(text.theyPass, { name: opponentName(mode, seat) });
  }
  if (view.turn === seat) return isBot ? playText.thinking : seatText.yourMove;
  return turnText(mode, seat, view.turn);
};

function CountChip({ seat, count, mine }: { seat: Seat; count: number; mine: boolean }) {
  return (
    <span
      class={`rev-count${mine ? " rev-count--me" : ""}`}
      data-testid={`rev-count-${seat}`}
      data-owner={seat}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <DiscFace seat={seat} />
      </svg>
      <span>{count}</span>
    </span>
  );
}

/** One seat of Reversi: the whole board upright, rings on the squares the seat may play. */
export function ReversiSeat(props: SeatProps<ReversiView, ReversiAction>) {
  const { seat, view, phase, isBot, submit, size, feel, reducedMotion } = props;
  const mine = phase === "playing" && view.winner === null && view.turn === seat && !isBot;
  const side = boardSide(size.width, size.height);
  const [shaken, setShaken] = useState<number | null>(null);

  useEffect(() => {
    if (shaken === null) return undefined;
    const timer = setTimeout(() => setShaken(null), 260);
    return () => clearTimeout(timer);
  }, [shaken]);

  // One seat plays the sound and sparks for every disc, whoever placed it.
  const moves = useRef(view.moves);
  useEffect(() => {
    const before = moves.current;
    moves.current = view.moves;
    if (seat !== "p1" || view.moves <= before || view.last === null) return;
    const mover = view.board.cells[view.last];
    if (mover === null || mover === undefined) return;
    const at = coordOf(view.last);
    const point = {
      seat: mover,
      x: (size.width - side) / 2 + ((at.x + 0.5) * side) / SIZE,
      y: HEAD + GAP + ((at.y + 0.5) * side) / SIZE,
    };
    feel.emit(CORNERS.includes(view.last) ? "score" : "tap", point);
  }, [seat, view, size, side, feel]);

  const legal = new Set(mine ? view.legal : []);
  const flipped = new Set(view.flipped);

  const onCellTap = (at: Coord): void => {
    if (!mine) return;
    const cell = cellOf(at);
    if (!legal.has(cell)) {
      setShaken(cell);
      feel.emit("miss");
      return;
    }
    submit({ cell });
  };

  const highlights: CellHighlight[] =
    view.last === null ? [] : [{ at: coordOf(view.last), kind: "last" }];
  const motion = !reducedMotion;

  return (
    <div
      class={`rev-seat${reducedMotion ? " rev-seat--still" : ""}`}
      data-testid={`rev-seat-${seat}`}
      data-turn={view.turn}
      data-moves={view.moves}
      data-mine={mine ? "true" : "false"}
    >
      <div class="rev-head">
        <TurnPrompt class="duo-hud--inline rev-say" data-testid={`rev-status-${seat}`}>
          {statusText(props)}
        </TurnPrompt>
        <span class="duo-hud duo-hud--inline rev-counts">
          <span class="duo-hud__label">{text.discs}</span>
          <CountChip seat={seat} count={view.counts[seat]} mine />
          <CountChip seat={otherSeat(seat)} count={view.counts[otherSeat(seat)]} mine={false} />
        </span>
      </div>
      <div
        class={`rev-board${mine ? "" : " rev-board--waiting"}`}
        style={{ width: `${side}px`, height: `${side}px` }}
      >
        <GridBoard
          board={view.board}
          testId={`rev-board-${seat}`}
          label={fill(text.board, { name: boardViewer(seat) })}
          checker={false}
          disabled={!mine}
          tappable="all"
          onCellTap={onCellTap}
          highlights={highlights}
          cellLabel={(disc, at) =>
            fill(text.square, {
              row: at.y + 1,
              column: at.x + 1,
              what:
                disc === null
                  ? legal.has(cellOf(at))
                    ? text.playable
                    : text.empty
                  : disc === "p1"
                    ? text.redDisc
                    : text.blueDisc,
            })
          }
          renderCell={(disc, at) => {
            const cell = cellOf(at);
            const stud = [18, 22, 50, 54].includes(cell) ? (
              <circle class="rev-stud" cx={0} cy={0} r={6} />
            ) : null;
            if (disc === null) {
              return (
                <g
                  class={shaken === cell && motion ? "rev-shake" : undefined}
                  data-testid={shaken === cell ? `rev-shake-${seat}` : undefined}
                >
                  {stud}
                  {legal.has(cell) ? (
                    <g data-testid={`rev-hint-${seat}-${cell}`}>
                      <circle class={`rev-hint rev-hint--${seat}`} cx={50} cy={50} r={26} />
                      <circle class="rev-hint-core" cx={50} cy={50} r={6} />
                    </g>
                  ) : null}
                </g>
              );
            }
            const turned = flipped.has(cell) && motion;
            return (
              <g key={turned ? `${cell}-${view.moves}` : cell} data-disc={disc}>
                {stud}
                {turned ? (
                  <FlipDisc
                    seat={disc}
                    from={otherSeat(disc)}
                    delay={wave(view.last ?? cell, cell) * WAVE_MS}
                  />
                ) : (
                  <DiscFace seat={disc} placed={motion && view.last === cell} />
                )}
              </g>
            );
          }}
        />
      </div>
    </div>
  );
}
