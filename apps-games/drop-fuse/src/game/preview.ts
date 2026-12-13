import { applyMove, landingRow, ROWS, type State } from "@web-games/drop-fuse-core";
import { tierName } from "../board/tiers";
import { t } from "../strings";

export interface Preview {
  readonly column: number;
  readonly row: number;
  /** Tier the drop fuses into, or null when it only lands. */
  readonly fusesInto: number | null;
  readonly overflows: boolean;
}

/** What dropping the next tile into `column` would do, computed with the real rules. */
export const previewDrop = (state: State, column: number): Preview => {
  const row = landingRow(state, column);
  const { events } = applyMove(state, column);
  const fuse = events.find((event) => event.type === "fuse");
  const fusesInto = fuse?.type === "fuse" ? fuse.toTier : null;
  return {
    column,
    row,
    fusesInto,
    overflows: events.some((event) => event.type === "overflow"),
  };
};

export const previewHint = (preview: Preview): string => {
  if (preview.overflows) return t("game.preview.overflow");
  if (preview.fusesInto !== null) {
    return t("game.preview.fuse", { name: tierName(preview.fusesInto) });
  }
  return t("game.preview.safe", { row: Math.min(preview.row, ROWS - 1) + 1 });
};

/** True when any column is one tile away from full. */
export const inDanger = (state: State): boolean =>
  state.cols.some((column) => column.length >= ROWS - 1);
