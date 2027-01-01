import {
  type AimLimits,
  angleLabel,
  angleToDirection,
  DEFAULT_AIM_LIMITS,
} from "@web-games/two-player-core/kits/aim";
import { fill } from "../../i18n";
import { aimText } from "../messages/aim";
import { type AimTone, TRACK, toneColour } from "./tone";

export interface AngleMeterProps {
  /** Radians, 0 = right, PI/2 = straight up. */
  angle: number;
  limits?: AimLimits;
  tone?: AimTone;
}

const CX = 60;
const CY = 56;
const R = 50;

const arcPoint = (angle: number, radius: number) => {
  const d = angleToDirection(angle);
  return { x: CX + d.x * radius, y: CY + d.y * radius };
};

/** A half-circle dial with a needle and the allowed arc highlighted. */
export function AngleMeter({
  angle,
  limits = DEFAULT_AIM_LIMITS,
  tone = "neutral",
}: AngleMeterProps) {
  const colour = toneColour(tone);
  const from = arcPoint(limits.maxAngle, R);
  const to = arcPoint(limits.minAngle, R);
  const needle = arcPoint(angle, R - 4);
  return (
    <figure class="aim-meter aim-meter--angle" data-testid="angle-meter" data-angle={angle}>
      <svg
        viewBox="0 0 120 62"
        width="100%"
        role="img"
        aria-label={fill(aimText.angleAt, { angle: angleLabel(angle) })}
      >
        <path
          d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`}
          fill="none"
          stroke={TRACK}
          stroke-width="6"
          stroke-linecap="round"
        />
        <path
          d={`M ${from.x} ${from.y} A ${R} ${R} 0 0 1 ${to.x} ${to.y}`}
          fill="none"
          stroke={colour}
          stroke-opacity="0.45"
          stroke-width="6"
          stroke-linecap="round"
        />
        <line
          x1={CX}
          y1={CY}
          x2={needle.x}
          y2={needle.y}
          stroke={colour}
          stroke-width="3"
          stroke-linecap="round"
          data-testid="angle-needle"
        />
        <circle cx={CX} cy={CY} r="4" fill={colour} />
      </svg>
      <figcaption class="aim-meter__label">
        {aimText.angle} <strong data-testid="angle-value">{angleLabel(angle)}</strong>
      </figcaption>
    </figure>
  );
}
