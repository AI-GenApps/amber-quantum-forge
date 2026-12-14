import type { MeterView } from "@web-games/two-player-core/games/83-hot-potato";
import { type BarBox, drawnMeter } from "./layout";

export interface ThrowBarProps {
  bar: BarBox;
  meter: MeterView | null;
  /** True when this seat holds the potato and its bar is live. */
  own: boolean;
  locked: boolean;
}

/** The sweeping throw bar: a track, a green zone and a marker. The rival's bar is mirrored and dim. */
export function ThrowBar({ bar, meter, own, locked }: ThrowBarProps) {
  const drawn = meter ? drawnMeter(meter, own) : null;
  const state = meter === null ? "air" : own ? "own" : "rival";
  return (
    <g
      class={`hp-bar hp-bar--${state}${locked ? " hp-bar--locked" : ""}`}
      data-testid="throw-bar"
      data-state={state}
      data-in-zone={meter?.inZone ? "true" : "false"}
      data-pos={drawn ? drawn.pos.toFixed(3) : ""}
    >
      <rect
        class="hp-bar__track"
        x={bar.x}
        y={bar.y}
        width={bar.width}
        height={bar.height}
        rx={bar.height / 2}
      />
      {drawn ? (
        <>
          <rect
            class="hp-bar__zone"
            x={bar.x + drawn.zoneStart * bar.width}
            y={bar.y + 3}
            width={drawn.zoneWidth * bar.width}
            height={bar.height - 6}
            rx={(bar.height - 6) / 2}
            data-testid="throw-zone"
          />
          <g
            transform={`translate(${bar.x + drawn.pos * bar.width} ${bar.y})`}
            data-testid="throw-marker"
          >
            <rect class="hp-bar__marker" x="-3" y="-6" width="6" height={bar.height + 12} rx="3" />
            <path class="hp-bar__cap" d="M-8 -12 L8 -12 L0 -2 Z" />
          </g>
        </>
      ) : null}
    </g>
  );
}
