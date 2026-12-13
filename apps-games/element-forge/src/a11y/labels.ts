import {
  BOARD_SIZE,
  CATALYST,
  DOWN,
  ELEMENTS,
  type ForgeEvent,
  LEFT,
  RIGHT,
  UP,
} from "@web-games/element-forge-core";
import { t } from "../strings";

/** "row 2, column 3" for a cell index. */
export const cellName = (cell: number): string =>
  t("a11y.cell", { row: Math.floor(cell / BOARD_SIZE) + 1, col: (cell % BOARD_SIZE) + 1 });

export const elementName = (tier: number): string => ELEMENTS[tier]?.name ?? "";

const DIRECTION_NAMES: Readonly<Record<number, string>> = {
  [UP]: t("dir.up"),
  [RIGHT]: t("dir.right"),
  [DOWN]: t("dir.down"),
  [LEFT]: t("dir.left"),
};

export const directionName = (direction: number): string => DIRECTION_NAMES[direction] ?? "";

/** The accessible name of a tile for its value (1..12 a material, 13 the catalyst) and cell. */
export const tileLabel = (value: number, cell: number): string =>
  value === CATALYST
    ? t("a11y.catalystTile", { cell: cellName(cell) })
    : t("a11y.tile", { name: elementName(value - 1), cell: cellName(cell) });

/** One sentence per thing that happened in a move, for the live region. */
export const describeMove = (
  direction: number,
  events: readonly ForgeEvent[],
  score: number,
): string => {
  const parts = [t("a11y.moved", { direction: directionName(direction) })];
  for (const event of events) {
    if (event.type === "merge") {
      parts.push(
        event.catalyst
          ? t("a11y.catalystMerged", { name: elementName(event.tier) })
          : t("a11y.merged", { name: elementName(event.tier) }),
      );
    } else if (event.type === "spawn") {
      parts.push(t("a11y.spawned", { name: elementName(event.tier), cell: cellName(event.at) }));
    } else if (event.type === "catalyst") {
      parts.push(t("a11y.catalystAppeared", { cell: cellName(event.at) }));
    } else if (event.type === "win") {
      parts.push(t("a11y.win"));
    } else if (event.type === "over") {
      parts.push(t("a11y.over"));
    }
  }
  parts.push(t("a11y.score", { score }));
  return parts.join(" ");
};
