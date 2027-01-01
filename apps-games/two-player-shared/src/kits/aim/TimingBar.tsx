import {
  stopTiming,
  type TimingBarConfig,
  type TimingResult,
  timingPosition,
} from "@web-games/two-player-core/kits/aim";
import { aimText } from "../messages/aim";
import { INK, PAPER, TRACK, toneColour } from "./tone";

export interface TimingBarProps {
  bar: TimingBarConfig;
  /** The current fixed step; the marker is drawn where the bar puts it. */
  tick: number;
  /** When set, the marker is frozen where the player stopped it. */
  stoppedAt?: number | null;
  /** Hides the sweet spot for a hard mode that shows only the track. */
  hideZones?: boolean;
}

const W = 120;

/** The marker sweeps along the bar; the sweet spot is drawn as two nested zones. */
export function TimingBar({ bar, tick, stoppedAt = null, hideZones = false }: TimingBarProps) {
  const at = stoppedAt ?? tick;
  const position = timingPosition(bar, at);
  const result: TimingResult | null = stoppedAt === null ? null : stopTiming(bar, stoppedAt);
  const good = bar.goodWidth * W;
  const perfect = bar.perfectWidth * W;
  const centre = bar.center * W;
  return (
    <figure
      class="aim-meter aim-meter--timing"
      data-testid="timing-bar"
      data-position={position.toFixed(3)}
      data-zone={result?.zone ?? "running"}
    >
      <svg viewBox={`0 0 ${W} 18`} width="100%" role="img" aria-label={aimText.timing}>
        <rect x="0" y="4" width={W} height="10" rx="5" fill={TRACK} />
        {!hideZones && (
          <>
            <rect
              x={centre - good / 2}
              y="4"
              width={good}
              height="10"
              fill={toneColour("p2")}
              fill-opacity="0.55"
            />
            <rect
              x={centre - perfect / 2}
              y="4"
              width={perfect}
              height="10"
              fill={toneColour("neutral")}
            />
          </>
        )}
        <rect
          x={position * W - 2}
          y="0"
          width="4"
          height="18"
          rx="2"
          fill={PAPER}
          stroke={INK}
          stroke-width="1"
          data-testid="timing-marker"
        />
      </svg>
      {result && (
        <figcaption class="aim-meter__label" data-testid="timing-result">
          {result.zone === "perfect"
            ? aimText.perfect
            : result.zone === "good"
              ? aimText.good
              : aimText.missed}
        </figcaption>
      )}
    </figure>
  );
}
