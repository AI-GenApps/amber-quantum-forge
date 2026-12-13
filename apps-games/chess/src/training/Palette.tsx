import { BLACK, type Piece, pieceColor, pieceType, WHITE } from "@web-games/chess-core";
import { Button } from "@web-games/kit";
import { colorTitle, pieceNoun } from "../a11y/labels";
import { useSettingsView } from "../app/hooks";
import { PieceGlyph } from "../board/pieces/PieceGlyph";
import { resolveBoardStyle } from "../board/themes";
import { Icon } from "../components/icons";
import { t } from "../strings";
import { paletteFor, type Tool, toolsEqual } from "./board-edit";

interface PaletteProps {
  readonly tool: Tool | null;
  readonly canClear: boolean;
  readonly onTool: (tool: Tool) => void;
  readonly onClear: () => void;
}

function PaletteRow({
  color,
  label,
  tool,
  onTool,
}: {
  readonly color: typeof WHITE | typeof BLACK;
  readonly label: string;
  readonly tool: Tool | null;
  readonly onTool: (tool: Tool) => void;
}) {
  const settings = useSettingsView();
  const style = resolveBoardStyle(settings.boardTheme, settings.pieceSet, settings.highContrast);
  return (
    <div class="ch-train-palette-row" role="toolbar" aria-label={label} data-color={color}>
      {paletteFor(color).map((piece: Piece) => {
        const choice: Tool = { kind: "piece", piece };
        const selected = toolsEqual(tool, choice);
        return (
          <button
            key={piece}
            type="button"
            class="ch-train-tool"
            data-palette-piece={`${pieceColor(piece) === WHITE ? "w" : "b"}${pieceType(piece)}`}
            aria-pressed={selected}
            aria-label={t("training.paletteItem", {
              color: colorTitle(color),
              piece: pieceNoun(pieceType(piece)),
            })}
            onClick={() => onTool(choice)}
          >
            <svg
              viewBox="0 0 100 100"
              width="100%"
              height="100%"
              aria-hidden="true"
              focusable="false"
            >
              <rect width={100} height={100} rx={14} fill={style.palette.dark} />
              <PieceGlyph
                piece={piece}
                paint={style.pieces}
                x={0}
                y={0}
                thick={style.highContrast}
              />
            </svg>
          </button>
        );
      })}
    </div>
  );
}

export function Palette({ tool, canClear, onTool, onClear }: PaletteProps) {
  const eraser: Tool = { kind: "erase" };
  return (
    <section class="ch-train-palette" aria-label={t("training.palette")}>
      <PaletteRow color={WHITE} label={t("training.paletteWhite")} tool={tool} onTool={onTool} />
      <PaletteRow color={BLACK} label={t("training.paletteBlack")} tool={tool} onTool={onTool} />
      <div class="ch-train-palette-extra">
        <button
          type="button"
          class="ch-train-eraser"
          data-palette-eraser="true"
          aria-pressed={toolsEqual(tool, eraser)}
          onClick={() => onTool(eraser)}
        >
          <Icon name="close" size={20} />
          <span>{t("training.eraser")}</span>
        </button>
        <Button variant="secondary" disabled={!canClear} onClick={onClear} class="ch-train-clear">
          <Icon name="restart" size={18} /> {t("training.clear")}
        </Button>
      </div>
    </section>
  );
}
