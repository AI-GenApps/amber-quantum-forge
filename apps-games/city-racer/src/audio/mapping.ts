import { ENGINE_RPM } from "./synth";

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
export const ramp = (v: number, from: number, to: number) => clamp((v - from) / (to - from), 0, 1);

export const IDLE_RPM = 1000;
export const TOP_RPM = 7400;
/** km/h each gear runs out at. */
const GEARS = [62, 98, 134, 170, 204, 240] as const;
/** Changes down once this far below the top of the gear beneath, so it never hunts. */
const DOWN = 0.82;
/** Seconds the drive is cut for a change. */
const SHIFT = 0.11;

/** What the engine would be doing. The car has one gear; this is only for the ears. */
export class Gearbox {
  gear = 0;
  rpm = IDLE_RPM;
  /** Seconds left of a gear change. */
  shifting = 0;

  reset(): void {
    this.gear = 0;
    this.rpm = IDLE_RPM;
    this.shifting = 0;
  }

  /** `free` lets the engine rev by itself, as on the grid. */
  update(seconds: number, kmh: number, throttle: number, free: boolean, sliding: boolean): void {
    const speed = Math.abs(kmh);
    this.shifting = Math.max(0, this.shifting - seconds);
    const top = () => GEARS[this.gear] as number;
    if (speed > top() && this.gear < GEARS.length - 1) {
      while (speed > top() && this.gear < GEARS.length - 1) this.gear++;
      this.shifting = SHIFT;
    } else
      while (this.gear > 0 && speed < (GEARS[this.gear - 1] as number) * DOWN) {
        this.gear--;
        // A blip on the way down.
        this.shifting = 0;
      }
    const push = clamp(throttle, 0, 1);
    // The clutch slips at a crawl, and so do the tyres in a slide.
    const geared = (speed / top()) * TOP_RPM * (sliding ? 1.08 : 1);
    const slipping = IDLE_RPM + push * 2400;
    const wanted = free
      ? IDLE_RPM + push * 4200
      : clamp(Math.max(geared, this.gear === 0 ? slipping : IDLE_RPM), IDLE_RPM, TOP_RPM);
    this.rpm += (wanted - this.rpm) * (1 - Math.exp(-seconds / (free ? 0.16 : 0.055)));
  }
}

/** How loud each engine loop is at a speed, equal in power, and how much faster it must play. */
export function engineMix(rpm: number): { gain: number; rate: number }[] {
  const at = Math.log(rpm);
  const marks = ENGINE_RPM.map((r) => Math.log(r));
  return ENGINE_RPM.map((base, i) => {
    const mark = marks[i] as number;
    const before = marks[i - 1];
    const after = marks[i + 1];
    let share = 1;
    if (at < mark && before !== undefined) share = ramp(at, before, mark);
    if (at > mark && after !== undefined) share = 1 - ramp(at, mark, after);
    return { gain: Math.sin((share * Math.PI) / 2), rate: rpm / base };
  });
}

/** Tyre noise from metres a second sideways, or from hard braking. */
export function squeal(sideways: number, kmh: number, braking: boolean): number {
  if (Math.abs(kmh) < 15) return 0;
  const slide = ramp(Math.abs(sideways), 2, 11);
  return Math.max(slide ** 1.5, braking ? 0.22 * ramp(Math.abs(kmh), 60, 160) : 0);
}

/** A knock too soft to hear is 0; 20 m/s and up is full. */
export const knock = (speed: number) => (speed < 1.5 ? 0 : 0.2 + 0.8 * ramp(speed, 1.5, 20));

/** How another car sounds from here: quieter far off, to one side, and bent by its speed. */
export function heard(
  from: { x: number; z: number; vx: number; vz: number },
  ear: { x: number; z: number; vx: number; vz: number; rx: number; rz: number },
): { gain: number; pan: number; rate: number } {
  const dx = from.x - ear.x;
  const dz = from.z - ear.z;
  const away = Math.hypot(dx, dz);
  const far = ramp(away, 45, 90);
  const gain = (1 - far) / (1 + (away / 9) ** 2);
  const size = Math.max(away, 1);
  const pan = clamp((dx * ear.rx + dz * ear.rz) / Math.max(away, 6), -1, 1) * 0.8;
  const parting = ((from.vx - ear.vx) * dx + (from.vz - ear.vz) * dz) / size;
  return { gain, pan, rate: clamp(343 / (343 + parting), 0.8, 1.25) };
}
