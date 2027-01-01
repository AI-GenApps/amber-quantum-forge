/** Every sound in the game is made here from numbers, so there is nothing to download or license. */
export const SAMPLE_RATE = 32000;

/** The speeds the engine is made at, in turns a minute. The mix between them covers the rest. */
export const ENGINE_RPM = [1700, 3500, 6600] as const;

const TAU = Math.PI * 2;

/** The same noise every time, so a sound never changes between visits. */
function noise(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2147483648 - 1;
  };
}

const samples = (seconds: number) => new Float32Array(Math.round(seconds * SAMPLE_RATE));

/** Scale to a peak of `peak`. */
function level(data: Float32Array, peak = 0.9): Float32Array {
  let top = 1e-6;
  for (const v of data) top = Math.max(top, Math.abs(v));
  for (let i = 0; i < data.length; i++) data[i] = ((data[i] as number) * peak) / top;
  return data;
}

/** A ringing filter at `hz`. Going round twice joins the end of a loop to its start. */
function resonate(input: Float32Array, hz: number, q: number, loop: boolean): Float32Array {
  const w = (TAU * hz) / SAMPLE_RATE;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b = alpha / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - alpha) / a0;
  const out = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let pass = loop ? 0 : 1; pass < 2; pass++)
    for (let i = 0; i < input.length; i++) {
      const x = input[i] as number;
      const y = b * (x - x2) - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      out[i] = y;
    }
  return out;
}

function mix(length: number, parts: readonly (readonly [Float32Array, number])[]): Float32Array {
  const out = new Float32Array(length);
  for (const [part, gain] of parts)
    for (let i = 0; i < length; i++) out[i] = (out[i] as number) + (part[i] as number) * gain;
  return out;
}

/** Each cylinder fires a little early or late, and louder or softer: that is the growl. */
const CYLINDERS = [
  { late: 0, loud: 1 },
  { late: 0.03, loud: 0.55 },
  { late: -0.015, loud: 0.92 },
  { late: 0.02, loud: 0.48 },
  { late: -0.02, loud: 0.97 },
  { late: 0.035, loud: 0.6 },
] as const;

/** A six-cylinder engine held at one speed, as a loop: a pulse per firing, heard down a pipe. */
function engineLoop(rpm: number): Float32Array {
  const random = noise(rpm);
  // One cycle is two turns, in which every cylinder fires once. A whole number of them loops.
  const cycles = Math.max(8, Math.round(rpm / 120));
  const length = Math.round((cycles * 120 * SAMPLE_RATE) / rpm);
  const pulses = new Float32Array(length);
  const firing = length / (cycles * CYLINDERS.length);
  const decay = Math.min(firing * 0.13, 0.0009 * SAMPLE_RATE);
  for (let cycle = 0; cycle < cycles; cycle++)
    CYLINDERS.forEach(({ late, loud }, k) => {
      const start = (cycle * CYLINDERS.length + k + late + random() * 0.008) * firing;
      const gain = loud * (1 + random() * 0.07);
      for (let j = 0; j < firing * 2; j++) {
        const at = (Math.round(start + j) + length) % length;
        const push = (j / decay) * Math.exp(1 - j / decay);
        pulses[at] = (pulses[at] as number) + gain * push * (1 + random() * 0.06);
      }
    });
  let mean = 0;
  for (const v of pulses) mean += v / length;
  for (let i = 0; i < length; i++) pulses[i] = (pulses[i] as number) - mean;
  const out = mix(length, [
    [pulses, 0.3],
    [resonate(pulses, 110, 0.9, true), 1.5],
    [resonate(pulses, 215, 1.1, true), 0.6],
    [resonate(pulses, 760, 1.4, true), 0.75],
    [resonate(pulses, 1700, 1.8, true), 0.6],
  ]);
  level(out, 1.5);
  // Overdriven a little, as a loud exhaust is.
  for (let i = 0; i < length; i++) out[i] = Math.tanh(out[i] as number);
  return level(out, 0.8);
}

/** Rubber sliding: a few whistling notes that waver, over a hiss. */
function squealLoop(): Float32Array {
  const random = noise(7);
  const raw = samples(2);
  for (let i = 0; i < raw.length; i++) raw[i] = random();
  const out = mix(raw.length, [
    [raw, 0.02],
    [resonate(raw, 870, 26, true), 1],
    [resonate(raw, 1130, 32, true), 0.9],
    [resonate(raw, 1710, 24, true), 0.45],
    [resonate(raw, 2600, 5, true), 0.12],
  ]);
  return level(out, 0.8);
}

/** Air and road rushing by. */
function windLoop(): Float32Array {
  const random = noise(11);
  const raw = samples(2.5);
  for (let i = 0; i < raw.length; i++) raw[i] = random();
  const out = mix(raw.length, [
    [resonate(raw, 180, 0.6, true), 1],
    [resonate(raw, 520, 0.7, true), 0.5],
    [resonate(raw, 1500, 0.8, true), 0.16],
  ]);
  return level(out, 0.8);
}

/** Metal along concrete. */
function scrapeLoop(): Float32Array {
  const random = noise(19);
  const raw = samples(1.2);
  let grit = 0;
  for (let i = 0; i < raw.length; i++) {
    if (random() > 0.985) grit = 1;
    grit *= 0.992;
    raw[i] = random() * (0.25 + grit);
  }
  const out = mix(raw.length, [
    [resonate(raw, 420, 1.5, true), 0.8],
    [resonate(raw, 1900, 3, true), 0.7],
    [resonate(raw, 3400, 4, true), 0.5],
  ]);
  return level(out, 0.8);
}

/** One knock: a thud, bent panels ringing and bits falling. `variant` makes them differ. */
function crash(variant: number): Float32Array {
  const random = noise(100 + variant * 17);
  const out = samples(0.9);
  const panels = [190, 283, 437, 661, 1020, 1570, 2410].map((hz) => ({
    hz: hz * (1 + random() * 0.12),
    phase: random() * Math.PI,
    fade: 9 + hz / 110,
  }));
  let dull = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const thud = Math.sin(TAU * (52 * t + 1.1 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 15);
    let ring = 0;
    for (const p of panels) ring += Math.sin(TAU * p.hz * t + p.phase) * Math.exp(-t * p.fade);
    const hiss = random();
    dull += (hiss - dull) * 0.35;
    const debris = random() > 0.997 ? random() * Math.exp(-t * 5) : 0;
    out[i] =
      Math.min(1, t * 900) *
      (thud * 1.2 + ring * 0.13 + dull * 1.3 * Math.exp(-t * 22) + debris * 0.5);
  }
  for (let i = 0; i < out.length; i++) {
    const end = (out.length - i) / (0.05 * SAMPLE_RATE);
    out[i] = Math.tanh((out[i] as number) * 1.6) * Math.min(1, end);
  }
  return level(out);
}

/** Air let go: the push out of a good drift. */
function whoosh(): Float32Array {
  const random = noise(29);
  const out = samples(0.7);
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    const f = 0.06 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.3));
    const high = random() - low - 0.7 * band;
    band += f * high;
    low += f * band;
    out[i] = band * Math.sin(Math.PI * t ** 0.5) ** 2;
  }
  return level(out, 0.8);
}

interface Note {
  hz: number;
  at: number;
  seconds: number;
}

/** Plain bell-like notes, for the beeps and chimes. */
function notes(list: readonly Note[]): Float32Array {
  const out = samples(Math.max(...list.map((n) => n.at + n.seconds)));
  for (const { hz, at, seconds } of list) {
    const from = Math.round(at * SAMPLE_RATE);
    const length = Math.round(seconds * SAMPLE_RATE);
    for (let i = 0; i < length && from + i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      const shape = Math.min(1, t * 200) * (1 - i / length) ** 1.6;
      const wave =
        Math.sin(TAU * hz * t) +
        0.3 * Math.sin(TAU * hz * 2 * t) +
        0.12 * Math.sin(TAU * hz * 3 * t);
      out[from + i] = (out[from + i] as number) + wave * shape;
    }
  }
  return level(out, 0.7);
}

const run = (hz: readonly number[], step: number, last: number) =>
  hz.map((h, i) => ({ hz: h, at: i * step, seconds: i === hz.length - 1 ? last : step * 1.8 }));

/** A city car's horn: two notes at once, buzzing. */
function horn(): Float32Array {
  const out = samples(0.45);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const edge = Math.min(1, t * 60, (0.45 - t) * 25);
    let v = 0;
    for (const hz of [392, 494])
      for (let k = 1; k <= 7; k++) v += Math.sin(TAU * hz * k * t) / k ** 0.8;
    out[i] = Math.tanh(v * 0.5) * edge;
  }
  return level(out, 0.6);
}

const ONE_SHOTS = {
  crash0: () => crash(0),
  crash1: () => crash(1),
  crash2: () => crash(2),
  whoosh,
  horn,
  tap: () => notes([{ hz: 660, at: 0, seconds: 0.07 }]),
  count: () => notes([{ hz: 440, at: 0, seconds: 0.22 }]),
  go: () => notes([{ hz: 880, at: 0, seconds: 0.6 }]),
  lap: () => notes(run([659, 880], 0.1, 0.4)),
  finalLap: () => notes(run([659, 659, 988], 0.13, 0.5)),
  win: () => notes(run([523, 659, 784, 1047], 0.13, 0.9)),
  finish: () => notes(run([523, 659, 784], 0.14, 0.7)),
  lose: () => notes(run([440, 392, 330], 0.18, 0.7)),
} as const;
export type OneShot = keyof typeof ONE_SHOTS;

export interface Sounds {
  engine: Float32Array[];
  squeal: Float32Array;
  wind: Float32Array;
  scrape: Float32Array;
  shots: Record<OneShot, Float32Array>;
}

export function makeSounds(): Sounds {
  const shots = Object.fromEntries(
    Object.entries(ONE_SHOTS).map(([name, make]) => [name, make()]),
  ) as Record<OneShot, Float32Array>;
  return {
    engine: ENGINE_RPM.map(engineLoop),
    squeal: squealLoop(),
    wind: windLoop(),
    scrape: scrapeLoop(),
    shots,
  };
}
