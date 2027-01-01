import { MoveFlag, pieceType } from "@web-games/chess-core";
import { otherSeat } from "@web-games/two-player-core";
import type { ChessAction, ChessView } from "@web-games/two-player-core/games/74-chess";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { TurnPrompt } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { sideText, turnText } from "../../shell/seats";
import { ChessBoard, ownerOf, PIECE_NAMES } from "./ChessBoard";
import {
  chessLayout,
  displayOf,
  whiteAtBottom as seatWhiteAtBottom,
  squareName,
  tileOrigin,
} from "./geometry";
import { text } from "./messages";
import { PieceIcon } from "./PieceGlyph";
import { PromotionChooser } from "./PromotionChooser";
import { useChessInput } from "./useChessInput";
import "./chess.css";

const drawText = (reason: string): string => {
  switch (reason) {
    case "threefold":
      return text.threefold;
    case "fifty-move":
      return text.fiftyMove;
    case "insufficient-material":
      return text.fewPieces;
    default:
      return seatText.draw;
  }
};

/** The line above a seat's board. */
export const statusText = (
  props: Pick<SeatProps<ChessView, ChessAction>, "seat" | "view" | "phase" | "isBot" | "mode">,
): string => {
  const { seat, view, phase, isBot, mode } = props;
  const { status } = view;
  if (view.winner === "draw") {
    return status.kind === "draw" ? drawText(status.reason) : text.stalemate;
  }
  if (view.winner !== null) {
    const other = mode === "bot" ? text.mateBot : text.mate;
    return sideText(mode, view.winner, text.mateYou, other);
  }
  if (phase !== "playing") return text.getReady;
  if (view.turn === seat) {
    const line = isBot ? text.thinking : seatText.yourMove;
    return status.kind === "check" ? fill(text.check, { status: line }) : line;
  }
  return turnText(mode, seat, view.turn);
};

/** Tray order: the most valuable captured piece first. */
const TRAY_ORDER = [5, 4, 3, 2, 1];

/** One seat of Chess: the whole board upright with this seat's pieces at the foot. */
export function ChessSeat(props: SeatProps<ChessView, ChessAction>) {
  const { seat, view, phase, isBot, submit, feel, size, reducedMotion } = props;
  const layout = useMemo(() => chessLayout(size), [size]);
  const bottomWhite = seatWhiteAtBottom(seat, view.white);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot;
  const input = useChessInput({ view, layout, whiteAtBottom: bottomWhite, enabled, submit });

  const captures = useMemo(() => {
    const taken = new Set<number>();
    if (input.selected === null) return taken;
    for (const move of view.legal) {
      if (move.from !== input.selected) continue;
      const enPassant = (move.flags & MoveFlag.EnPassant) !== 0;
      if (enPassant || (view.position.board[move.to] ?? 0) !== 0) taken.add(move.to);
    }
    return taken;
  }, [input.selected, view.legal, view.position]);

  // One seat plays the sound and sparks for every move, whoever made it.
  const plies = useRef(view.keys.length);
  useEffect(() => {
    const before = plies.current;
    plies.current = view.keys.length;
    if (seat !== "p1" || view.keys.length <= before || view.last === null) return;
    const mover = otherSeat(view.turn);
    const tile = tileOrigin(layout, displayOf(view.last.to, mover === view.white));
    const took =
      view.captured.p1.length + view.captured.p2.length > 0 &&
      (view.last.flags & (MoveFlag.Capture | MoveFlag.EnPassant)) !== 0;
    feel.emit(took ? "hit" : "tap", {
      seat: mover,
      x: tile.x + layout.square / 2,
      y: tile.y + layout.square / 2,
    });
  }, [seat, view, layout, feel]);

  const tray = [...view.captured[seat]].sort(
    (a, b) => TRAY_ORDER.indexOf(a) - TRAY_ORDER.indexOf(b),
  );
  const rival = otherSeat(seat);
  const promoDisplay = input.promotion
    ? displayOf(input.promotion.to, bottomWhite)
    : { x: 0, y: 0 };
  // Buttons for the keyboard and screen readers: pieces that can move, then where they can go.
  const reachable = input.selected === null ? input.movable : input.targets;

  return (
    <div
      class={`chs chs--${seat}${enabled || phase !== "playing" ? "" : " chs--waiting"}`}
      data-testid={`chs-${seat}`}
      data-turn={view.turn}
      data-plies={view.keys.length}
      data-enabled={enabled ? "true" : "false"}
      data-selected={input.selected === null ? undefined : squareName(input.selected)}
    >
      <div class="chs__head" style={{ top: `${layout.headTop}px`, height: "28px" }}>
        <TurnPrompt class="duo-hud--inline chs__say" data-testid={`chs-status-${seat}`}>
          {enabled && input.hint ? input.hint : statusText(props)}
        </TurnPrompt>
        <span class="chs__tray" data-testid={`chs-tray-${seat}`} data-count={tray.length}>
          {tray.map((type, i) => (
            <span key={`${type}-${i}`} class="chs__taken" data-kind={PIECE_NAMES[type]}>
              <PieceIcon type={type} seat={rival} />
            </span>
          ))}
        </span>
      </div>
      <ChessBoard
        view={view}
        layout={layout}
        seat={seat}
        bottomWhite={bottomWhite}
        selected={input.selected}
        targets={input.targets}
        captures={captures}
        drag={input.drag}
        animate={!reducedMotion}
      />
      {/* Touch goes through the seat zone; these buttons are the keyboard and screen reader route. */}
      <div class="chs__keys">
        {enabled && input.promotion === null
          ? reachable.map((square) => {
              const at = tileOrigin(layout, displayOf(square, bottomWhite));
              const piece = view.position.board[square] ?? 0;
              const label =
                piece === 0
                  ? squareName(square)
                  : fill(text.pieceAt, {
                      square: squareName(square),
                      side: ownerOf(view, piece) === "p1" ? text.red : text.blue,
                      piece: text.pieces[pieceType(piece) as keyof typeof text.pieces],
                    });
              return (
                <button
                  key={square}
                  type="button"
                  class="chs__key"
                  data-testid={`chs-key-${seat}-${squareName(square)}`}
                  aria-label={
                    input.selected === null
                      ? fill(text.pickUp, { piece: label })
                      : fill(text.moveTo, { square: label })
                  }
                  style={{
                    left: `${at.x}px`,
                    top: `${at.y}px`,
                    width: `${layout.square}px`,
                    height: `${layout.square}px`,
                  }}
                  onClick={() => input.tapSquare(square)}
                />
              );
            })
          : null}
      </div>
      {input.promotion === null ? null : (
        <PromotionChooser
          seat={seat}
          layout={layout}
          display={promoDisplay}
          pending={input.promotion}
          onChoose={input.choosePromotion}
        />
      )}
    </div>
  );
}
