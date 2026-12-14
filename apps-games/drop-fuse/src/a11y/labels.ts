import { type DropFuseEvent, ROWS } from "@web-games/drop-fuse-core";
import { tierName } from "../board/tiers";
import { t } from "../strings";

export const tierLabel = (tier: number): string => t("tier.label", { name: tierName(tier), tier });

export const tileLabel = (tier: number, col: number, row: number): string =>
  t("game.tileAt", { tile: tierLabel(tier), col: col + 1, row: row + 1 });

export const columnLabel = (
  column: number,
  filled: number,
  nextTier: number,
  extra: string | null,
): string => {
  const base = [
    t("game.column", { n: column + 1 }),
    t("game.columnState", { filled, rows: ROWS }),
    t("game.columnDrop", { tile: tierName(nextTier) }),
  ];
  return (extra ? [...base, extra] : base).join(". ");
};

/** The sentence a screen reader hears after a move. */
export const spokenMove = (
  events: readonly DropFuseEvent[],
  score: number,
  record = false,
): string => {
  const parts: string[] = [];
  for (const event of events) {
    switch (event.type) {
      case "drop":
        parts.push(t("say.drop", { tile: tierName(event.tier), col: event.column + 1 }));
        break;
      case "fuse":
        parts.push(
          t("say.fuse", {
            count: event.size,
            from: tierName(event.tier),
            to: tierName(event.toTier),
          }),
        );
        break;
      case "chain":
        parts.push(t(record ? "say.chainRecord" : "say.chain", { n: event.links }));
        break;
      case "overflow":
        parts.push(t("say.overflow", { col: event.column + 1 }));
        break;
      case "win":
        parts.push(t("say.win", { name: tierName(10) }));
        break;
      case "gameOver":
        parts.push(t("say.over", { score: event.score }));
        break;
      default:
        break;
    }
  }
  if (!events.some((event) => event.type === "gameOver")) parts.push(t("say.score", { score }));
  return parts.join(" ");
};
