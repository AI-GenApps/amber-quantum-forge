import {
  BLACK,
  type Color,
  type Move,
  type Position,
  type Square,
  WHITE,
} from "@web-games/chess-core";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSettingsView } from "../app/hooks";
import { PromotionSheet } from "../game/PromotionSheet";
import { t } from "../strings";
import { Board, type SlideRequest, type SquarePair } from "./Board";
import { type BoardStyle, resolveBoardStyle } from "./themes";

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
  readonly rookSlide?: SlideRequest | null;
  readonly resetKey: string | number;
  /** Face to face: Black's pieces and the Black promotion picker are turned around. */
  readonly rotateBlack?: boolean;
  readonly onMove: (move: Move) => void;
}

/** The frame colours reach the stylesheet as custom properties so the lattice is plain CSS. */
const frameVars = (style: BoardStyle): Record<string, string> => ({
  "--ch-frame-a": style.palette.frame,
  "--ch-frame-b": style.palette.frameAlt ?? style.palette.frame,
  "--ch-frame-edge": style.palette.hairline,
});

export function PlayBoard(props: PlayBoardProps) {
  const { motion, feedback } = useApp();
  const settings = useSettingsView();
  const [promotion, setPromotion] = useState<{ moves: readonly Move[] } | null>(null);
  const style = resolveBoardStyle(settings.boardTheme, settings.pieceSet, settings.highContrast);
  const color = props.selectableColor ?? WHITE;
  return (
    <div
      class="ch-board-frame"
      data-frame={style.palette.id}
      data-lattice={style.palette.frameAlt === undefined ? "false" : "true"}
      style={frameVars(style)}
    >
      <div class="ch-board-wrap">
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
          rookSlide={props.rookSlide ?? null}
          motion={motion}
          rotateBlack={props.rotateBlack === true}
          label={t("board.label")}
          resetKey={props.resetKey}
          onMove={props.onMove}
          onPromote={(_from, _to, moves) => setPromotion({ moves })}
          onIllegal={() => feedback.emit("illegal")}
          onSelect={() => feedback.emit("select")}
        />
      </div>
      <PromotionSheet
        open={promotion !== null}
        color={color}
        moves={promotion?.moves ?? []}
        style={style}
        rotated={props.rotateBlack === true && color === BLACK}
        onPick={(move) => {
          setPromotion(null);
          props.onMove(move);
        }}
        onClose={() => setPromotion(null)}
      />
    </div>
  );
}
