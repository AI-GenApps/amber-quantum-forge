export interface ShakeOffset {
  readonly x: number;
  readonly y: number;
  /** Degrees. */
  readonly angle: number;
}

export interface Shake {
  /** Adds shake, 0 to 1. Kicks add up and are capped at 1. */
  kick(strength: number): void;
  /** Advances time and decays the shake. */
  step(dtMs: number): void;
  /** Current offset, zero when calm. */
  offset(): ShakeOffset;
  /** 0 to 1. */
  readonly trauma: number;
  reset(): void;
}

export interface ShakeOptions {
  /** Largest offset in pixels at full trauma. */
  maxPixels?: number;
  /** Largest rotation in degrees at full trauma. */
  maxDegrees?: number;
  /** Trauma lost per second. */
  decayPerSecond?: number;
}

const ZERO: ShakeOffset = { x: 0, y: 0, angle: 0 };

/** Screen shake as "trauma" that decays; the offset grows with trauma squared so small hits stay small. */
export const createShake = (options: ShakeOptions = {}): Shake => {
  const maxPixels = options.maxPixels ?? 10;
  const maxDegrees = options.maxDegrees ?? 1.2;
  const decay = options.decayPerSecond ?? 1.8;
  let trauma = 0;
  let time = 0;
  return {
    kick(strength) {
      trauma = Math.min(1, trauma + Math.max(0, strength));
    },
    step(dtMs) {
      time += dtMs;
      trauma = Math.max(0, trauma - (decay * dtMs) / 1000);
    },
    offset() {
      if (trauma <= 0) return ZERO;
      const power = trauma * trauma;
      const t = time / 1000;
      return {
        x: Math.sin(t * 61.3) * maxPixels * power,
        y: Math.sin(t * 47.9 + 1.7) * maxPixels * power,
        angle: Math.sin(t * 33.1 + 3.1) * maxDegrees * power,
      };
    },
    get trauma() {
      return trauma;
    },
    reset() {
      trauma = 0;
    },
  };
};
