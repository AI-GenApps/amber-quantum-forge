import { angleFromMarker, powerFromMarker } from "@web-games/two-player-core/games/25-cannon-duel";
import { angleLabel, powerLabel } from "@web-games/two-player-core/kits/aim";
import { angleToMarker, powerToMarker } from "./geometry";
import { text } from "./messages";

export interface ShotBarsProps {
  stage: "angle" | "power" | "flight" | "beat" | "over";
  /** Running marker, 0 to 1, while a bar runs. */
  marker: number | null;
  angle: number | null;
  power: number | null;
  /** True when this seat is the one to shoot; the other seat's bars are greyed. */
  live: boolean;
}

interface BarProps {
  id: "angle" | "power";
  label: string;
  position: number | null;
  locked: boolean;
  running: boolean;
  value: string;
}

const W = 120;

function Bar({ id, label, position, locked, running, value }: BarProps) {
  const x = position === null ? null : 4 + position * (W - 8);
  return (
    <li
      class={`cd-bar cd-bar--${id}`}
      data-testid={`bar-${id}`}
      data-state={locked ? "locked" : running ? "running" : "waiting"}
    >
      <span class="cd-bar__label">{label}</span>
      <svg
        viewBox={`0 0 ${W} 14`}
        class="cd-bar__track"
        role="img"
        aria-label={`${label} ${value}`}
      >
        <rect x="0" y="3" width={W} height="8" rx="4" class="cd-bar__rail" />
        {x === null ? null : (
          <>
            <rect x="0" y="3" width={x} height="8" rx="4" class="cd-bar__fill" />
            <rect
              x={x - 3}
              y="0"
              width="6"
              height="14"
              rx="3"
              class={locked ? "cd-bar__mark cd-bar__mark--locked" : "cd-bar__mark"}
              data-testid={`mark-${id}`}
            />
          </>
        )}
      </svg>
      <span class="cd-bar__value" data-testid={`value-${id}`}>
        {value}
      </span>
    </li>
  );
}

/** The two timing bars of a shot: the angle sweeps first, then the power. */
export function ShotBars({ stage, marker, angle, power, live }: ShotBarsProps) {
  const angleRunning = stage === "angle" && marker !== null;
  const powerRunning = stage === "power" && marker !== null;
  const anglePos = angleRunning ? marker : angle === null ? null : angleToMarker(angle);
  const powerPos = powerRunning ? marker : power === null ? null : powerToMarker(power);
  return (
    <ul class={`cd-bars${live ? "" : " cd-bars--idle"}`} data-testid="shot-bars">
      <Bar
        id="angle"
        label={text.angle}
        position={anglePos}
        locked={angle !== null && !angleRunning}
        running={angleRunning}
        value={
          angleRunning && marker !== null
            ? angleLabel(angleFromMarker(marker))
            : angle === null
              ? "--"
              : angleLabel(angle)
        }
      />
      <Bar
        id="power"
        label={text.power}
        position={powerPos}
        locked={power !== null && !powerRunning}
        running={powerRunning}
        value={
          powerRunning && marker !== null
            ? powerLabel(powerFromMarker(marker))
            : power === null
              ? "--"
              : powerLabel(power)
        }
      />
    </ul>
  );
}
