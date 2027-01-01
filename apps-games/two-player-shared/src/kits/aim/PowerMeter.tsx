import { clamp, powerLabel } from "@web-games/two-player-core/kits/aim";
import { aimText } from "../messages/aim";
import { type AimTone, INK, TRACK, toneColour } from "./tone";

export interface PowerMeterProps {
  /** 0 to 1. */
  power: number;
  tone?: AimTone;
  /** Where a good shot lies, as a mark on the track (0 to 1). Optional. */
  mark?: number;
  label?: string;
}

/** A horizontal power bar with a read-out. Pure SVG, drawn in code. */
export function PowerMeter({
  power,
  tone = "neutral",
  mark,
  label = aimText.power,
}: PowerMeterProps) {
  const level = clamp(power, 0, 1);
  const colour = toneColour(tone);
  return (
    <figure class="aim-meter aim-meter--power" data-testid="power-meter" data-power={level}>
      <svg
        viewBox="0 0 120 16"
        width="100%"
        role="img"
        aria-label={`${label} ${powerLabel(level)}`}
      >
        <rect x="0" y="3" width="120" height="10" rx="5" fill={TRACK} />
        <rect x="0" y="3" width={120 * level} height="10" rx="5" fill={colour} />
        {mark !== undefined && (
          <rect x={clamp(mark, 0, 1) * 120 - 1} y="0" width="2" height="16" rx="1" fill={INK} />
        )}
      </svg>
      <figcaption class="aim-meter__label">
        {label} <strong data-testid="power-value">{powerLabel(level)}</strong>
      </figcaption>
    </figure>
  );
}
