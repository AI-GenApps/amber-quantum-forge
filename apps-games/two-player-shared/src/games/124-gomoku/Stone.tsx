import type { Seat } from "@web-games/two-player-core";
import { sprite } from "../../themes/sprites";

/** One stone in a 100 by 100 box: Red's has a dot, Blue's has a ring. */
export function Stone({ seat }: { seat: Seat }) {
  const art = sprite("124-gomoku", seat);
  if (art) return <image href={art} width={100} height={100} />;
  return (
    <g class={`gmk-stone gmk-stone--${seat}`}>
      <circle class="gmk-stone__body" cx={50} cy={50} r={41} />
      {seat === "p1" ? (
        <circle class="gmk-stone__dot" cx={50} cy={50} r={12} />
      ) : (
        <circle class="gmk-stone__ring" cx={50} cy={50} r={20} />
      )}
    </g>
  );
}
