/**
 * Original sound effects, synthesised in code at start-up (no recorded or downloaded audio).
 * Each generator returns mono samples in -1..1 for a given sample rate.
 */
export type SoundId =
  | "pick"
  | "place"
  | "flip"
  | "draw"
  | "foundation"
  | "illegal"
  | "undo"
  | "button"
  | "win"
  | "star"
  | "deal";

type Sample = (t: number) => number;

interface Recipe {
  readonly duration: number;
  readonly sample: Sample;
}

const TAU = Math.PI * 2;
const decay = (t: number, rate: number): number => Math.exp(-t * rate);

/** Deterministic pseudo noise so the buffers are identical on every run. */
const noiseAt = (n: number): number => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

const tone = (freq: number, t: number): number => Math.sin(TAU * freq * t);

const thump =
  (freq: number, noise: number): Sample =>
  (t) =>
    (tone(freq, t) * 0.6 + noiseAt(Math.floor(t * 22050)) * noise * decay(t, 80)) * decay(t, 38);

const chime =
  (freqs: readonly number[], rate: number): Sample =>
  (t) =>
    freqs.reduce((sum, f, i) => sum + tone(f, t) * decay(t, rate + i * 3) * (1 - i * 0.18), 0) /
    freqs.length;

const arpeggio =
  (notes: readonly number[], step: number): Sample =>
  (t) => {
    let sum = 0;
    notes.forEach((f, i) => {
      const local = t - i * step;
      if (local >= 0) sum += (tone(f, local) + 0.4 * tone(f * 2, local)) * decay(local, 5);
    });
    return sum / 2.4;
  };

export const RECIPES: Readonly<Record<SoundId, Recipe>> = {
  pick: { duration: 0.07, sample: thump(520, 0.25) },
  place: { duration: 0.12, sample: thump(210, 0.55) },
  flip: { duration: 0.09, sample: (t) => noiseAt(Math.floor(t * 18000)) * 0.35 * decay(t, 45) },
  draw: { duration: 0.1, sample: thump(330, 0.7) },
  foundation: { duration: 0.45, sample: chime([880, 1318.5, 1760], 9) },
  illegal: { duration: 0.16, sample: (t) => tone(150, t) * 0.5 * decay(t, 18) },
  undo: { duration: 0.12, sample: (t) => tone(440 - t * 700, t) * 0.4 * decay(t, 24) },
  button: { duration: 0.06, sample: (t) => tone(660, t) * 0.3 * decay(t, 60) },
  win: { duration: 1.6, sample: arpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.16) },
  star: { duration: 0.5, sample: chime([1046.5, 1568], 7) },
  deal: { duration: 0.3, sample: thump(260, 0.8) },
};

export const SOUND_IDS = Object.keys(RECIPES) as SoundId[];

export const renderSamples = (id: SoundId, sampleRate: number): Float32Array => {
  const recipe = RECIPES[id];
  const length = Math.max(1, Math.floor(recipe.duration * sampleRate));
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const fade = Math.min(1, (length - i) / (sampleRate * 0.01));
    out[i] = Math.max(-1, Math.min(1, recipe.sample(t) * fade));
  }
  return out;
};

/** A slow, quiet pad that loops without a click: sine partials whose periods divide the length. */
export const renderMusic = (sampleRate: number): Float32Array => {
  const seconds = 16;
  const length = seconds * sampleRate;
  const out = new Float32Array(length);
  const partials: ReadonlyArray<readonly [number, number]> = [
    [110, 0.5],
    [164.81, 0.3],
    [220, 0.28],
    [277.18, 0.18],
    [329.63, 0.14],
  ];
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let sum = 0;
    partials.forEach(([freq, amp], index) => {
      const hz = Math.round(freq * seconds) / seconds;
      const swell = 0.6 + 0.4 * Math.sin((TAU * (index + 1) * t) / seconds);
      sum += Math.sin(TAU * hz * t) * amp * swell;
    });
    out[i] = sum * 0.22;
  }
  return out;
};
