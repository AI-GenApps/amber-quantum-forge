import type { GameState } from "@web-games/solitaire-core";
import { redealsLeft } from "../a11y/labels";
import type { Rect } from "./layout";

interface StockBadgeProps {
  readonly state: GameState;
  readonly rect: Rect | undefined;
  /** True while the game suggests using the stock. */
  readonly nudge: boolean;
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

interface Counts {
  readonly count: number | null;
  /** Redeals left, shown with the recycle arrow, when they are limited. */
  readonly redeals: number | null;
  /** True for an empty stock with unlimited redeals: the arrow alone says "turn the waste over". */
  readonly recycle: boolean;
  readonly label: string;
}

/** What the badge shows: Spider counts rows left to deal, Klondike counts cards (and redeals when limited). */
const countsFor = (state: GameState): Counts | null => {
  if (state.options.variant === "spider") {
    const rows = Math.floor(state.stock.length / 10);
    return rows > 0
      ? {
          count: rows,
          redeals: null,
          recycle: false,
          label: `${plural(rows, "deal", "deals")} left`,
        }
      : null;
  }
  if (state.options.variant !== "klondike") return null;
  const redeals = redealsLeft(state);
  const cards = state.stock.length;
  const recycle = cards === 0 && redeals === null && state.waste.length > 0;
  if (cards === 0 && redeals === null && !recycle) return null;
  const parts = [
    cards > 0 ? `${plural(cards, "card", "cards")} in the stock` : "Stock empty",
    redeals === null ? null : `${plural(redeals, "redeal", "redeals")} left`,
    recycle ? "tap to turn the waste over" : null,
  ].filter(Boolean);
  return { count: cards > 0 ? cards : null, redeals, recycle, label: parts.join(", ") };
};

/** Sits over the stock pile. It never takes pointer input, so taps still reach the stock. */
export function StockBadge({ state, rect, nudge }: StockBadgeProps) {
  if (!rect) return null;
  const counts = countsFor(state);
  const style = {
    width: `${rect.w}px`,
    height: `${rect.h}px`,
    transform: `translate(${rect.x}px, ${rect.y}px)`,
  };
  return (
    <>
      {nudge ? <div class="stock-ring" data-testid="stock-nudge" style={style} /> : null}
      {counts ? (
        <div class="stock-badge-wrap" style={style}>
          <span class="stock-badge" data-testid="stock-badge" role="img" aria-label={counts.label}>
            {counts.count !== null ? <span class="stock-badge-count">{counts.count}</span> : null}
            {counts.redeals !== null ? (
              <span class="stock-badge-redeals">&#8635;{counts.redeals}</span>
            ) : null}
            {counts.recycle ? <span class="stock-badge-redeals">&#8635;</span> : null}
          </span>
        </div>
      ) : null}
    </>
  );
}
