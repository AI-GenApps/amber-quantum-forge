/** Every sound is built here from sine waves and noise: original, no files, no network. */
export const SOUND_IDS = [
  "button",
  "gate",
  "pop",
  "thud",
  "leak",
  "ready",
  "champion",
  "quake",
  "swap",
  "coin",
  "buy",
  "error",
  "win",
  "lose",
  "pad",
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

/** A pitch glide from `from` to `to` Hz over `seconds`, then a steady tone. */
const sweep =
  (from: number, to: number, seconds: number, rate: number): Voice =>
  (t) => {
    const k = Math.min(t, seconds);
    const phase =
      from * k + ((to - from) * k * k) / (2 * seconds) + (t > seconds ? to * (t - seconds) : 0);
    return Math.sin(2 * Math.PI * phase) * decay(t, rate);
  };

const crackle = (): Voice => {
  const next = noise();
  return (t) => (next() > 0.8 ? next() : next() * 0.1) * decay(t, 14);
};

const thud =
  (hz: number): Voice =>
  (t) =>
    (sine(hz - 40 * Math.min(t * 8, 1), t) * 0.9 + (t < 0.02 ? sine(700, t) * 0.4 : 0)) *
    decay(t, 18);

const click: Voice = (t) => sine(1400, t) * decay(t, 90) * 0.6;

const rumble = (): Voice => {
  const next = noise();
  let low = 0;
  return (t) => {
    low += (next() - low) * 0.06;
    return (low * 2.2 + sine(70, t) * 0.5) * decay(t, 5);
  };
};

/** A slow pad: four chords of sine partials. Every frequency is a multiple of 1/8 Hz so the 8 s loop is seamless. */
const PAD_SECONDS = 8;
const CHORDS: readonly (readonly number[])[] = [
  [110, 164.5, 220],
  [87.375, 130.875, 174.75],
  [130.875, 196.25, 261.75],
  [98, 147, 196],
];
const pad: Voice = (t) => {
  const slot = PAD_SECONDS / CHORDS.length;
  const index = Math.floor(t / slot) % CHORDS.length;
  const chord = CHORDS[index] as readonly number[];
  const swell = Math.sin((Math.PI * (t % slot)) / slot) ** 0.7;
  let sum = 0;
  for (const hz of chord) sum += sine(hz, t) + sine(hz * 2, t) * 0.25;
  return (sum / chord.length) * 0.5 * swell;
};

const RECIPES: Readonly<Record<SoundId, { seconds: number; voice: () => Voice; gain: number }>> = {
  button: { seconds: 0.06, voice: () => click, gain: 0.6 },
  gate: { seconds: 0.18, voice: () => bell(880, 16), gain: 0.35 },
  pop: { seconds: 0.09, voice: crackle, gain: 0.45 },
  thud: { seconds: 0.2, voice: () => thud(140), gain: 0.6 },
  leak: { seconds: 0.45, voice: () => sweep(420, 110, 0.4, 5), gain: 0.65 },
  ready: { seconds: 0.5, voice: () => notes([659.25, 987.77], 0.1, 7), gain: 0.55 },
  champion: { seconds: 0.7, voice: () => sweep(180, 720, 0.5, 3), gain: 0.55 },
  quake: { seconds: 0.5, voice: rumble, gain: 0.7 },
  swap: { seconds: 0.14, voice: () => sweep(500, 900, 0.1, 18), gain: 0.4 },
  coin: { seconds: 0.3, voice: () => notes([1046.5, 1318.5], 0.07, 12), gain: 0.5 },
  buy: { seconds: 0.4, voice: () => notes([523.25, 783.99], 0.09, 9), gain: 0.6 },
  error: { seconds: 0.2, voice: () => sweep(260, 180, 0.15, 14), gain: 0.5 },
  win: { seconds: 0.9, voice: () => notes([523.25, 659.25, 783.99, 1046.5], 0.13, 6), gain: 0.7 },
  lose: { seconds: 0.7, voice: () => notes([392, 311.13, 261.63], 0.16, 7), gain: 0.65 },
  pad: { seconds: PAD_SECONDS, voice: () => pad, gain: 0.28 },
};

/** The samples of a sound, mono, -1 to 1, with a short fade at both ends so nothing clicks. */
export const synthSamples = (id: SoundId): Float32Array => {
  const recipe = RECIPES[id];
  const count = Math.round(recipe.seconds * SAMPLE_RATE);
  const voice = recipe.voice();
  const out = new Float32Array(count);
  const fade = id === "pad" ? 0 : Math.round(SAMPLE_RATE * 0.004);
  for (let i = 0; i < count; i += 1) {
    const edge = fade === 0 ? 1 : Math.min(1, i / fade, (count - 1 - i) / fade);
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

const isSoundId = (value: string): value is SoundId =>
  (SOUND_IDS as readonly string[]).includes(value);

const SCHEME = "synth:";

/** The `fetchBuffer` the audio manager uses: "synth:gate" is generated, never fetched. */
export const synthFetch = async (url: string): Promise<ArrayBuffer> => {
  const id = url.startsWith(SCHEME) ? url.slice(SCHEME.length) : "";
  if (!isSoundId(id)) throw new Error(`Unknown sound: ${url}`);
  return synthWav(id);
};

export const synthUrl = (id: SoundId): string => `${SCHEME}${id}`;
