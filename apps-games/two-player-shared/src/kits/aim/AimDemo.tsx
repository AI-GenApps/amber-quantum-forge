import { createRng } from "@web-games/kit";
import {
  type AimInput,
  createTimingBar,
  nudgeAim,
  previewTrajectory,
  rollWind,
} from "@web-games/two-player-core/kits/aim";
import { useMemo, useState } from "preact/hooks";
import { AngleMeter } from "./AngleMeter";
import { PowerMeter } from "./PowerMeter";
import { TimingBar } from "./TimingBar";
import { TrajectoryPreview } from "./TrajectoryPreview";
import { WindGauge } from "./WindGauge";

const AREA = { width: 300, height: 160 } as const;
const BAR = createTimingBar({ period: 90, center: 0.62, perfectWidth: 0.08, goodWidth: 0.24 });
const MAX_WIND = 60;

export interface AimDemoProps {
  /** Seed for the wind. Different seeds give different winds. */
  seed?: number;
  seat?: "p1" | "p2";
}

/**
 * The aim kit on one screen: step the angle and power, watch the preview arc bend with the wind,
 * and stop the timing bar. A building block for the aim-and-shoot games, not part of the catalog.
 */
export function AimDemo({ seed = 1, seat = "p1" }: AimDemoProps) {
  const [aim, setAim] = useState<AimInput>({ angle: Math.PI / 3, power: 0.6 });
  const [tick, setTick] = useState(0);
  const [stopped, setStopped] = useState<number | null>(null);
  const wind = useMemo(() => rollWind(createRng(seed), { maxStrength: MAX_WIND }), [seed]);
  const dots = useMemo(
    () =>
      previewTrajectory({
        origin: { x: 20, y: AREA.height - 10 },
        aim,
        maxSpeed: 320,
        physics: { gravity: 260, wind: wind.accel },
        dt: 1 / 60,
        maxSteps: 600,
        bounds: { minX: 0, maxX: AREA.width, groundY: AREA.height - 10 },
        every: 4,
      }),
    [aim, wind],
  );
  const step = (dAngle: number, dPower: number) => setAim((a) => nudgeAim(a, { dAngle, dPower }));
  return (
    <section class="aim-demo" data-testid="aim-demo">
      <div class="aim-demo__arena" style={{ position: "relative" }}>
        <TrajectoryPreview points={dots} width={AREA.width} height={AREA.height} tone={seat} />
      </div>
      <AngleMeter angle={aim.angle} tone={seat} />
      <PowerMeter power={aim.power} tone={seat} />
      <WindGauge wind={wind} maxStrength={MAX_WIND} />
      <TimingBar bar={BAR} tick={tick} stoppedAt={stopped} />
      <div class="aim-demo__buttons">
        <button
          type="button"
          class="duo-button"
          data-testid="angle-up"
          onClick={() => step(0.1, 0)}
        >
          Angle +
        </button>
        <button
          type="button"
          class="duo-button"
          data-testid="angle-down"
          onClick={() => step(-0.1, 0)}
        >
          Angle -
        </button>
        <button
          type="button"
          class="duo-button"
          data-testid="power-up"
          onClick={() => step(0, 0.1)}
        >
          Power +
        </button>
        <button
          type="button"
          class="duo-button"
          data-testid="power-down"
          onClick={() => step(0, -0.1)}
        >
          Power -
        </button>
        <button
          type="button"
          class="duo-button"
          data-testid="timing-advance"
          onClick={() => setTick((t) => t + 10)}
        >
          Tick
        </button>
        <button
          type="button"
          class="duo-button"
          data-testid="timing-stop"
          onClick={() => setStopped(tick)}
        >
          Stop
        </button>
      </div>
    </section>
  );
}
