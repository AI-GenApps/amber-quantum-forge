import type { AudioManager } from "@web-games/kit";
import type { FeedbackEvent } from "../feedback/events";

/** One tone of a sound: a sine (or square) with a quick attack and an exponential decay. */
export interface Note {
  readonly hz: number;
  readonly ms: number;
  /** Start offset in ms. */
  readonly at?: number;
  readonly gain?: number;
  readonly wave?: "sine" | "square";
}

/** All sounds are synthesised in code (no audio files, nothing to license). */
export const SOUND_NOTES: Readonly<Record<FeedbackEvent, readonly Note[]>> = {
  slide: [{ hz: 196, ms: 70, gain: 0.35 }],
  merge: [
    { hz: 523, ms: 120, gain: 0.5 },
    { hz: 784, ms: 160, at: 70, gain: 0.45 },
  ],
  milestone: [
    { hz: 523, ms: 140, gain: 0.45 },
    { hz: 659, ms: 140, at: 90, gain: 0.45 },
    { hz: 784, ms: 140, at: 180, gain: 0.45 },
    { hz: 1047, ms: 260, at: 270, gain: 0.45 },
  ],
  win: [
    { hz: 523, ms: 180, gain: 0.5 },
    { hz: 659, ms: 180, at: 140, gain: 0.5 },
    { hz: 784, ms: 180, at: 280, gain: 0.5 },
    { hz: 1047, ms: 420, at: 420, gain: 0.5 },
    { hz: 1319, ms: 480, at: 560, gain: 0.35 },
  ],
  gameover: [
    { hz: 392, ms: 200, gain: 0.45 },
    { hz: 330, ms: 220, at: 160, gain: 0.45 },
    { hz: 262, ms: 360, at: 340, gain: 0.45 },
  ],
  illegal: [{ hz: 110, ms: 90, gain: 0.3, wave: "square" }],
  undo: [
    { hz: 660, ms: 60, gain: 0.3 },
    { hz: 440, ms: 90, at: 50, gain: 0.3 },
  ],
};

export const SAMPLE_RATE = 22_050;

/** Mono samples for a list of notes; pure, so the tests can check length and range. */
export const renderNotes = (notes: readonly Note[], sampleRate = SAMPLE_RATE): Float32Array => {
  const end = Math.max(...notes.map((note) => (note.at ?? 0) + note.ms));
  const out = new Float32Array(Math.ceil((end / 1000) * sampleRate));
  for (const note of notes) {
    const start = Math.floor(((note.at ?? 0) / 1000) * sampleRate);
    const length = Math.floor((note.ms / 1000) * sampleRate);
    const peak = note.gain ?? 0.4;
    for (let i = 0; i < length && start + i < out.length; i += 1) {
      const t = i / sampleRate;
      const attack = Math.min(1, i / (sampleRate * 0.004));
      const decay = Math.exp((-5 * i) / length);
      const phase = Math.sin(2 * Math.PI * note.hz * t);
      const wave = note.wave === "square" ? Math.sign(phase) * 0.6 : phase;
      out[start + i] = (out[start + i] ?? 0) + wave * peak * attack * decay;
    }
  }
  return out;
};

export type BufferFactory = (samples: Float32Array, sampleRate: number) => unknown;

/** `AudioBuffer` where the browser has the constructor; null elsewhere (sound stays off). */
export const defaultBufferFactory: BufferFactory = (samples, sampleRate) => {
  const Ctor = (globalThis as { AudioBuffer?: new (options: object) => unknown }).AudioBuffer;
  if (!Ctor) return null;
  try {
    const buffer = new Ctor({ length: samples.length, sampleRate, numberOfChannels: 1 }) as {
      copyToChannel(data: Float32Array, channel: number): void;
    };
    buffer.copyToChannel(samples, 0);
    return buffer;
  } catch {
    return null;
  }
};

/** Registers every sound; returns how many were made. */
export const installSounds = (
  audio: Pick<AudioManager, "addBuffer">,
  factory: BufferFactory = defaultBufferFactory,
): number => {
  let made = 0;
  for (const [id, notes] of Object.entries(SOUND_NOTES)) {
    const buffer = factory(renderNotes(notes), SAMPLE_RATE);
    if (buffer === null) continue;
    audio.addBuffer(id, buffer);
    made += 1;
  }
  return made;
};
