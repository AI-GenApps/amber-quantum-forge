import { parseFen } from "@web-games/chess-core";
import { useEffect, useState } from "preact/hooks";
import { useSettingsView } from "../app/hooks";
import { Board } from "../board/Board";
import { layoutBoard } from "../board/layout";
import { resolveBoardStyle } from "../board/themes";
import type { DiagramSpec } from "./diagrams";

const DIAGRAM_MAX_PX = 320;
const DIAGRAM_GUTTER_PX = 16;

const diagramPixels = (): number => {
  const width = typeof window === "undefined" ? 360 : window.innerWidth;
  return layoutBoard(width - DIAGRAM_GUTTER_PX, DIAGRAM_MAX_PX).board;
};

export interface DiagramProps {
  readonly spec: DiagramSpec;
  readonly label: string;
}

export function Diagram({ spec, label }: DiagramProps) {
  const settings = useSettingsView();
  const [pixels, setPixels] = useState(diagramPixels);
  useEffect(() => {
    const update = (): void => setPixels(diagramPixels());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const parsed = parseFen(spec.fen);
  if (!parsed.ok) return null;
  const style = resolveBoardStyle(settings.boardTheme, settings.pieceSet, settings.highContrast);
  return (
    <div
      class="ch-board-wrap ch-diagram"
      data-diagram="true"
      style={{ width: `${pixels}px`, height: `${pixels}px` }}
    >
      <Board
        position={parsed.position}
        flipped={false}
        style={style}
        showCoordinates={spec.coordinates}
        showLegalMoves={false}
        legal={[]}
        selectableColor={null}
        autoQueen={false}
        lastMove={spec.last}
        checkSquare={spec.check}
        hintFrom={null}
        hintArrow={spec.arrow}
        slide={null}
        motion={null}
        label={label}
        resetKey={spec.fen}
        onMove={() => undefined}
        onPromote={() => undefined}
      />
    </div>
  );
}
