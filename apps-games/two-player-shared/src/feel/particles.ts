import type { Rng } from "@web-games/kit";

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Milliseconds left. */
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: "dot" | "square";
}

export interface BurstSpec {
  count: number;
  colors: readonly string[];
  /** Pixels per second, lower and upper bound. */
  speed: readonly [number, number];
  lifeMs: readonly [number, number];
  size: readonly [number, number];
  /** Downward pull in pixels per second squared. */
  gravity?: number;
  shape?: "dot" | "square";
}

export interface ParticleSystem {
  emit(spec: BurstSpec, x: number, y: number, rng: Rng): void;
  step(dtMs: number): void;
  list(): readonly Particle[];
  count(): number;
  clear(): void;
}

/** Cap so a mash of taps never grows the list without bound. */
export const MAX_PARTICLES = 240;

export const createParticleSystem = (maxParticles = MAX_PARTICLES): ParticleSystem => {
  let particles: Particle[] = [];
  const gravities = new WeakMap<Particle, number>();
  return {
    emit(spec, x, y, rng) {
      const room = Math.max(0, maxParticles - particles.length);
      const count = Math.min(spec.count, room);
      for (let i = 0; i < count; i += 1) {
        const angle = rng.float(0, Math.PI * 2);
        const speed = rng.float(spec.speed[0], spec.speed[1]);
        const life = rng.float(spec.lifeMs[0], spec.lifeMs[1]);
        const particle: Particle = {
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life,
          maxLife: life,
          size: rng.float(spec.size[0], spec.size[1]),
          color: rng.pick(spec.colors),
          shape: spec.shape ?? "dot",
        };
        gravities.set(particle, spec.gravity ?? 0);
        particles.push(particle);
      }
    },
    step(dtMs) {
      const dt = dtMs / 1000;
      for (const p of particles) {
        p.vy += (gravities.get(p) ?? 0) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dtMs;
      }
      particles = particles.filter((p) => p.life > 0);
    },
    list: () => particles,
    count: () => particles.length,
    clear() {
      particles = [];
    },
  };
};
