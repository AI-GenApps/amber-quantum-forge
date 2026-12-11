// biome-ignore-all lint/a11y/useSemanticElements: svg group acting as a grid cell
// biome-ignore-all lint/a11y/noStaticElementInteractions: svg group acting as a grid cell
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: svg group acting as a grid cell
import { type Piece, type Square as SquareId, squareName } from "@web-games/chess-core";
import { squareLabel } from "../a11y/labels";
import { Coordinates, HintSquare, LastMoveMark } from "./marks";
import { type BoardStyle, marksOf } from "./themes";

export interface SquareProps {
  readonly square: SquareId;
  readonly x: number;
  readonly y: number;
  readonly light: boolean;
  readonly piece: Piece;
  readonly style: BoardStyle;
  readonly tabbable: boolean;
  readonly selected: boolean;
  readonly lastMove: boolean;
  readonly hint: boolean;
  readonly file: string | null;
  readonly rank: string | null;
  readonly onFocus: (square: SquareId) => void;
}

export function BoardSquare(props: SquareProps) {
  const { style, square } = props;
  const { palette } = style;
  const marks = marksOf(palette);
  const tinted = palette.lastLight !== undefined && palette.lastDark !== undefined;
  let fill = props.light ? palette.light : palette.dark;
  if (props.lastMove && tinted) fill = props.light ? palette.lastLight : palette.lastDark;
  if (props.selected && palette.selection !== undefined) fill = palette.selection;
  return (
    <g
      role="gridcell"
      data-square={squareName(square)}
      data-light={props.light ? "true" : "false"}
      aria-label={squareLabel(square, props.piece)}
      aria-selected={props.selected}
      tabindex={props.tabbable ? 0 : -1}
      transform={`translate(${props.x} ${props.y})`}
      onFocus={() => props.onFocus(square)}
    >
      <rect class="ch-square" width={100} height={100} fill={fill} />
      {props.lastMove ? (
        <LastMoveMark paint={marks} thick={style.highContrast} plain={tinted} />
      ) : null}
      {props.file !== null || props.rank !== null ? (
        <Coordinates
          palette={style.palette}
          light={props.light}
          file={props.file}
          rank={props.rank}
        />
      ) : null}
      {props.hint ? <HintSquare paint={marks} thick={style.highContrast} /> : null}
    </g>
  );
}
