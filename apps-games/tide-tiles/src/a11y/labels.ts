import {
  isFrozenCell,
  MAX_TIER,
  type Move,
  RECEDE_TIER,
  SIZE,
  type State,
  type TideEvent,
  tileValue,
} from "@web-games/tide-tiles-core";
import { t } from "../strings";

export const tileName = (tier: number): string =>
  t(`tile.${Math.min(Math.max(tier, 1), MAX_TIER)}` as "tile.1");

export const directionName = (move: Move): string =>
  t((["dir.up", "dir.right", "dir.down", "dir.left"] as const)[move]);

export const cellLabel = (state: State, cell: number): string => {
  const row = Math.floor(cell / SIZE) + 1;
  const col = (cell % SIZE) + 1;
  const frozen = isFrozenCell(state.tide, cell);
  const tier = state.board[cell] ?? 0;
  if (tier === 0) {
    return t(frozen ? "board.cellEmptyFrozen" : "board.cellEmpty", { row, col });
  }
  return t(frozen ? "board.cellFrozen" : "board.cell", {
    row,
    col,
    name: tileName(tier),
    value: tileValue(tier),
  });
};

export const rowsLabel = (rows: number): string =>
  rows === 1 ? t("say.rowsOne") : t("say.rowsMany", { rows });

/** What a screen reader hears after one swipe. */
export const spokenSwipe = (
  move: Move,
  events: readonly TideEvent[],
  state: State,
  winNow: boolean,
): string => {
  const parts: string[] = [t("say.swiped", { direction: directionName(move) })];
  const merges = events.filter((event) => event.type === "merge");
  const top = merges.reduce((tier, event) => Math.max(tier, event.tier), 0);
  if (merges.length === 1) {
    parts.push(t("say.merge", { name: tileName(top), value: tileValue(top) }));
  } else if (merges.length > 1) {
    parts.push(t("say.merges", { count: merges.length, name: tileName(top) }));
  }
  for (const event of events) {
    if (event.type === "tide-rise") parts.push(t("say.rise", { rows: rowsLabel(event.tide) }));
    if (event.type === "tide-recede") parts.push(t("say.recede"));
  }
  parts.push(t("say.score", { score: state.score }));
  if (winNow) parts.push(t("say.win", { name: tileName(state.top) }));
  if (events.some((event) => event.type === "game-over")) {
    parts.push(t("say.over", { score: state.score }));
  }
  return parts.join(" ");
};

export const isBigMerge = (tier: number): boolean => tier >= RECEDE_TIER;
