import { type Color, type Move, type Position, type Square, WHITE } from "@web-games/chess-core";
import { useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSettingsView } from "../app/hooks";
import { PromotionSheet } from "../game/PromotionSheet";
import { t } from "../strings";
import { Board, type SlideRequest, type SquarePair } from "./Board";
import { BOARD_MAX_PX, layoutBoard, MIN_SQUARE_PX } from "./layout";
import { resolveBoardStyle } from "./themes";

export interface PlayBoardProps {
  readonly position: Position;
  readonly legal: readonly Move[];
  readonly selectableColor: Color | null;
  readonly flipped: boolean;
  readonly lastMove: SquarePair | null;
  readonly checkSquare: Square | null;
  readonly hintFrom: Square | null;
  readonly hintArrow: SquarePair | null;
  readonly slide: SlideRequest | null;
  readonly resetKey: string | number;
  readonly onMove: (move: Move) => void;
}

const BOARD_HEIGHT_SHARE = 0.58;

const viewport = (): { width: number; height: number } => ({
  width: typeof window === "undefined" ? 360 : window.innerWidth,
  height: typeof window === "undefined" ? 640 : window.innerHeight,
});

export const useBoardPixels = (): number => {
  const [size, setSize] = useState(viewport);
  useEffect(() => {
    const update = (): void => setSize(viewport());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const cap = Math.min(BOARD_MAX_PX, Math.max(8 * MIN_SQUARE_PX, size.height * BOARD_HEIGHT_SHARE));
  return layoutBoard(size.width, cap).board;
};

export function PlayBoard(props: PlayBoardProps) {
  const { motion, feedback } = useApp();
  const settings = useSettingsView();
  const pixels = useBoardPixels();
  const [promotion, setPromotion] = useState<{ moves: readonly Move[] } | null>(null);
  const style = resolveBoardStyle(settings.boardTheme, settings.pieceSet, settings.highContrast);
  const color = props.selectableColor ?? WHITE;
  return (
    <div class="ch-board-wrap" style={{ width: `${pixels}px`, height: `${pixels}px` }}>
      <Board
        position={props.position}
        flipped={props.flipped}
        style={style}
        showCoordinates={settings.showCoordinates}
        showLegalMoves={settings.showLegalMoves}
        legal={props.legal}
        selectableColor={props.selectableColor}
        autoQueen={settings.autoQueen}
        lastMove={props.lastMove}
        checkSquare={props.checkSquare}
        hintFrom={props.hintFrom}
        hintArrow={props.hintArrow}
        slide={props.slide}
        motion={motion}
        label={t("board.label")}
        resetKey={props.resetKey}
        onMove={props.onMove}
        onPromote={(_from, _to, moves) => setPromotion({ moves })}
        onIllegal={() => feedback.emit("illegal")}
        onSelect={() => feedback.emit("select")}
      />
      <PromotionSheet
        open={promotion !== null}
        color={color}
        moves={promotion?.moves ?? []}
        style={style}
        onPick={(move) => {
          setPromotion(null);
          props.onMove(move);
        }}
        onClose={() => setPromotion(null)}
      />
    </div>
  );
}
