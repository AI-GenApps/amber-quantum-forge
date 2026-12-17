import { readWind, type Wind } from "@web-games/two-player-core/kits/aim";
import { INK, PAPER, TRACK } from "./tone";

export interface WindGaugeProps {
  wind: Wind;
  /** The strongest wind the game can roll, to scale the bars. */
  maxStrength: number;
}

/** An arrow and three bars: which way the wind blows and how hard. */
export function WindGauge({ wind, maxStrength }: WindGaugeProps) {
  const reading = readWind(wind, maxStrength);
  const dir = reading.direction;
  return (
    <figure
      class="aim-meter aim-meter--wind"
      data-testid="wind-gauge"
      data-direction={dir}
      data-bars={reading.bars}
    >
      <svg
        viewBox="0 0 120 24"
        width="100%"
        role="img"
        aria-label={
          dir === 0
            ? "No wind"
            : `Wind ${dir > 0 ? "right" : "left"}, strength ${reading.bars} of 3`
        }
      >
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={30 + i * 22}
            y={8 - i * 2}
            width="16"
            height={8 + i * 4}
            rx="3"
            fill={i < reading.bars ? PAPER : TRACK}
          />
        ))}
        {dir !== 0 && (
          <path
            d={dir > 0 ? "M 100 12 L 88 4 L 88 20 Z" : "M 20 12 L 32 4 L 32 20 Z"}
            fill={INK}
            stroke={PAPER}
            stroke-width="1.5"
            transform={dir > 0 ? "translate(6 0)" : "translate(-6 0)"}
          />
        )}
      </svg>
      <figcaption class="aim-meter__label">
        {dir === 0 ? "Calm" : dir > 0 ? "Wind →" : "← Wind"}
      </figcaption>
    </figure>
  );
}
