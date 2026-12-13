/** Every sound is built here from sine waves and noise: original, no files, no network. */
export const SOUND_IDS = [
  "slide",
  "merge",
  "ice",
  "lock",
  "button",
  "undo",
  "star",
  "win",
  "lose",
] as const;
export type SoundId = (typeof SOUND_IDS)[number];

const SAMPLE_RATE = 22_050;

type Voice = (t: number) => number;

const sine = (hz: number, t: number): number => Math.sin(2 * Math.PI * hz * t);
const decay = (t: number, rate: number): number => Math.exp(-rate * t);

/** A small deterministic noise source so the same sound is the same bytes every time. */
const noise = (): (() => number) => {
  let state = 0x9e3779b9;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x80000000 - 1;
  };
};

const bell =
  (hz: number, rate: number): Voice =>
  (t) =>
    (sine(hz, t) * 0.7 + sine(hz * 2.01, t) * 0.25 + sine(hz * 3.02, t) * 0.1) * decay(t, rate);

const notes =
  (list: readonly number[], gap: number, rate: number): Voice =>
  (t) => {
    let sum = 0;
    list.forEach((hz, i) => {
      const local = t - i * gap;
      if (local >= 0) sum += bell(hz, rate)(local);
    });
    return sum * 0.55;
  };

const swish = (flip: boolean): Voice => {
  const next = noise();
  let low = 0;
  return (t) => {
    const progress = flip ? 1 - Math.min(t / 0.1, 1) : Math.min(t / 0.1, 1);
    low += (next() - low) * (0.08 + 0.3 * progress);
    return low * Math.sin(Math.PI * Math.min(t / 0.1, 1)) * 1.6;
  };
};

const crackle = (): Voice => {
  const next = noise();
  return (t) => {
    const grain = next() > 0.9 ? next() : 0;
    return (grain * 1.4 + next() * 0.12) * decay(t, 12);
  };
};

const thud = (): Voice => (t) =>
  (sine(110 - 50 * Math.min(t * 6, 1), t) * 0.9 + (t < 0.02 ? sine(900, t) * 0.4 : 0)) *
  decay(t, 16);

const click: Voice = (t) => sine(1400, t) * decay(t, 90) * 0.6;

const RECIPES: Readonly<Record<SoundId, { seconds: number; voice: () => Voice; gain: number }>> = {
  slide: { seconds: 0.11, voice: () => swish(false), gain: 0.5 },
  merge: { seconds: 0.3, voice: () => bell(523.25, 11), gain: 0.7 },
  ice: { seconds: 0.3, voice: crackle, gain: 0.7 },
  lock: { seconds: 0.28, voice: thud, gain: 0.8 },
  button: { seconds: 0.06, voice: () => click, gain: 0.6 },
  undo: { seconds: 0.11, voice: () => swish(true), gain: 0.5 },
  star: { seconds: 0.4, voice: () => bell(880, 8), gain: 0.6 },
  win: { seconds: 0.9, voice: () => notes([523.25, 659.25, 783.99, 1046.5], 0.13, 6), gain: 0.7 },
  lose: { seconds: 0.7, voice: () => notes([392, 311.13, 261.63], 0.16, 7), gain: 0.65 },
};

/** The samples of a sound, mono, -1 to 1, with a short fade at both ends so nothing clicks. */
export const synthSamples = (id: SoundId): Float32Array => {
  const recipe = RECIPES[id];
  const count = Math.round(recipe.seconds * SAMPLE_RATE);
  const voice = recipe.voice();
  const out = new Float32Array(count);
  const fade = Math.round(SAMPLE_RATE * 0.004);
  for (let i = 0; i < count; i += 1) {
    const edge = Math.min(1, i / fade, (count - 1 - i) / fade);
    const value = voice(i / SAMPLE_RATE) * recipe.gain * edge;
    out[i] = Math.max(-1, Math.min(1, value));
  }
  return out;
};

/** A complete 16-bit mono WAV file of a sound, ready for `decodeAudioData`. */
export const synthWav = (id: SoundId): ArrayBuffer => {
  const samples = synthSamples(id);
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string): void => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    view.setInt16(44 + i * 2, Math.round((samples[i] as number) * 32767), true);
  }
  return buffer;
};

export const isSoundId = (value: string): value is SoundId =>
  (SOUND_IDS as readonly string[]).includes(value);

const SCHEME = "synth:";

/** The `fetchBuffer` the audio manager uses: "synth:merge" is generated, never fetched. */
export const synthFetch = async (url: string): Promise<ArrayBuffer> => {
  const id = url.startsWith(SCHEME) ? url.slice(SCHEME.length) : "";
  if (!isSoundId(id)) throw new Error(`Unknown sound: ${url}`);
  return synthWav(id);
};

export const synthUrl = (id: SoundId): string => `${SCHEME}${id}`;
