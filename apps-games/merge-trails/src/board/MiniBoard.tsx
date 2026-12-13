import { parseRows } from "@web-games/merge-trails-core";
import { useMemo } from "preact/hooks";
import type { Palette } from "../theme/palette";
import { BoardView } from "./BoardView";
import { createCounter, tilesFromCells } from "./tiles";

export interface MiniBoardProps {
  /** Rows written like a level map: `.` empty, `#` stone, `*` ice, `L` lock, `K` key, `1`..`9`. */
  readonly rows: readonly string[];
  readonly label: string;
  readonly palette?: Palette;
}

/** A small still board for the how-to-play pages and onboarding. */
export function MiniBoard({ rows, label, palette = "normal" }: MiniBoardProps) {
  const size = rows.length;
  const cells = useMemo(() => parseRows(rows, size), [rows, size]);
  const tiles = useMemo(() => tilesFromCells(cells, createCounter()), [cells]);
  return <BoardView size={size} cells={cells} tiles={tiles} palette={palette} label={label} mini />;
}
