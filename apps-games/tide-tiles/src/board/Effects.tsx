import { SIZE } from "@web-games/tide-tiles-core";
import type { Burst, TideFx } from "../game/types";

const BUBBLES = 8;

/** Original merge celebration: a ring and a spray of bubbles from the merge cell. */
export function BurstView({ burst }: { readonly burst: Burst }) {
  const count = BUBBLES + (burst.big ? 4 : 0);
  return (
    <div
      class={`tt-burst${burst.big ? " tt-burst--big" : ""}`}
      aria-hidden="true"
      style={{
        "--c": burst.cell % SIZE,
        "--r": Math.floor(burst.cell / SIZE),
        "--tt-bg": `var(--tt-tile-${burst.tier})`,
      }}
    >
      <span class="tt-burst-ring" />
      {Array.from({ length: count }, (_, i) => (
        <i
          key={i}
          style={{ "--a": `${(360 / count) * i}deg`, "--d": `${i % 2 === 0 ? 1 : 0.7}` }}
        />
      ))}
    </div>
  );
}

/** A band of foam that sweeps across the board when the tide recedes. */
export function SweepView({ fx }: { readonly fx: TideFx | null }) {
  if (fx?.kind !== "recede") return null;
  return <div key={fx.token} class="tt-sweep" aria-hidden="true" />;
}
