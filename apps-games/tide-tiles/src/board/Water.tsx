import { SIZE } from "@web-games/tide-tiles-core";
import type { TideFx } from "../game/types";

const WAVE = "M0 8 Q 12.5 0 25 8 T 50 8 T 75 8 T 100 8 V 16 H 0 Z";

/** The sea: fills the bottom `tide` rows, with a wave edge. Drawn in code, no art needed. */
export function Water({ tide, fx }: { readonly tide: number; readonly fx: TideFx | null }) {
  return (
    <div
      class={`tt-water${fx ? ` tt-water--${fx.kind}` : ""}`}
      data-tide={tide}
      aria-hidden="true"
      style={{ "--tide": tide, "--rows": SIZE }}
    >
      {/* biome-ignore lint/a11y/noSvgWithoutTitle: decorative, the whole water layer is aria-hidden */}
      <svg key={fx?.token ?? 0} class="tt-wave" viewBox="0 0 100 16" preserveAspectRatio="none">
        <path d={WAVE} fill="currentColor" />
      </svg>
      <div class="tt-water-fill" />
    </div>
  );
}
