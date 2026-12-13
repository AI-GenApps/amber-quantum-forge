/** Sound effects are synthesised here, so the game needs no audio files and no network. */

export const SAMPLE_RATE = 22_050;

export interface Note {
  /** Frequency in Hz. */
  readonly hz: number;
  /** Start in seconds. */
  readonly at: number;
  readonly length: number;
  readonly gain: number;
  readonly wave?: "sine" | "triangle" | "square";
}

const oscillator = (wave: Note["wave"], phase: number): number => {
  switch (wave) {
    case "square":
      return Math.sin(phase) >= 0 ? 0.6 : -0.6;
    case "triangle":
      return (2 / Math.PI) * Math.asin(Math.sin(phase));
    default:
      return Math.sin(phase);
  }
};

/** Mixes the notes (each with a fast attack and an exponential decay) into 16-bit mono samples. */
export const render = (notes: readonly Note[], seconds: number): Int16Array => {
  const out = new Float32Array(Math.ceil(seconds * SAMPLE_RATE));
  for (const note of notes) {
    const start = Math.floor(note.at * SAMPLE_RATE);
    const count = Math.floor(note.length * SAMPLE_RATE);
    for (let i = 0; i < count && start + i < out.length; i += 1) {
      const t = i / SAMPLE_RATE;
      const attack = Math.min(1, i / 120);
      const decay = Math.exp((-5 * i) / count);
      const sample = oscillator(note.wave, 2 * Math.PI * note.hz * t);
      out[start + i] = (out[start + i] as number) + sample * note.gain * attack * decay;
    }
  }
  const pcm = new Int16Array(out.length);
  for (let i = 0; i < out.length; i += 1) {
    pcm[i] = Math.round(Math.max(-1, Math.min(1, out[i] as number)) * 32_000);
  }
  return pcm;
};

/** A canonical 44-byte-header RIFF/WAVE file of 16-bit mono PCM. */
export const toWav = (pcm: Int16Array): Uint8Array => {
  const bytes = new Uint8Array(44 + pcm.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string): void => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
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
  view.setUint32(40, pcm.length * 2, true);
  for (let index = 0; index < pcm.length; index += 1) {
    view.setInt16(44 + index * 2, pcm[index] as number, true);
  }
  return bytes;
};
