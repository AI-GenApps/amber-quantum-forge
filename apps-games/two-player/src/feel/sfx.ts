import type { AudioManager } from "@web-games/kit";

export const SFX_IDS = [
  "tap",
  "score",
  "hit",
  "miss",
  "win",
  "lose",
  "tick",
  "go",
  "handoff",
] as const;
export type SfxId = (typeof SFX_IDS)[number];

export interface Note {
  /** Start pitch in Hz. */
  hz: number;
  /** Pitch at the end of the note, for a slide. */
  toHz?: number;
  ms: number;
  wave: "sine" | "square" | "triangle" | "noise";
  gain: number;
}

/** Every sound is a short run of notes made in code; no audio files ship. */
export const SFX_NOTES: Readonly<Record<SfxId, readonly Note[]>> = {
  tap: [{ hz: 520, toHz: 640, ms: 60, wave: "triangle", gain: 0.5 }],
  score: [
    { hz: 660, ms: 70, wave: "triangle", gain: 0.55 },
    { hz: 880, ms: 110, wave: "triangle", gain: 0.55 },
  ],
  hit: [{ hz: 180, toHz: 70, ms: 140, wave: "noise", gain: 0.5 }],
  miss: [{ hz: 300, toHz: 150, ms: 160, wave: "sine", gain: 0.45 }],
  win: [
    { hz: 523, ms: 110, wave: "triangle", gain: 0.55 },
    { hz: 659, ms: 110, wave: "triangle", gain: 0.55 },
    { hz: 784, ms: 110, wave: "triangle", gain: 0.55 },
    { hz: 1047, ms: 260, wave: "triangle", gain: 0.55 },
  ],
  lose: [
    { hz: 392, ms: 150, wave: "sine", gain: 0.5 },
    { hz: 330, ms: 150, wave: "sine", gain: 0.5 },
    { hz: 262, ms: 300, wave: "sine", gain: 0.5 },
  ],
  tick: [{ hz: 440, ms: 70, wave: "square", gain: 0.25 }],
  go: [{ hz: 880, ms: 220, wave: "square", gain: 0.3 }],
  handoff: [
    { hz: 392, ms: 90, wave: "sine", gain: 0.4 },
    { hz: 587, ms: 140, wave: "sine", gain: 0.4 },
  ],
};

export const SAMPLE_RATE = 22050;

/** Renders notes into mono samples between -1 and 1, with a short fade so notes never click. */
export const renderNotes = (notes: readonly Note[], sampleRate = SAMPLE_RATE): Float32Array => {
  const lengths = notes.map((note) => Math.max(1, Math.round((note.ms / 1000) * sampleRate)));
  const out = new Float32Array(lengths.reduce((a, b) => a + b, 0));
  let offset = 0;
  let noise = 12345;
  notes.forEach((note, index) => {
    const length = lengths[index] as number;
    const fade = Math.min(length / 4, sampleRate * 0.008);
    let phase = 0;
    for (let i = 0; i < length; i += 1) {
      const progress = i / length;
      const hz = note.hz + ((note.toHz ?? note.hz) - note.hz) * progress;
      phase += (2 * Math.PI * hz) / sampleRate;
      let sample: number;
      switch (note.wave) {
        case "sine":
          sample = Math.sin(phase);
          break;
        case "square":
          sample = Math.sin(phase) >= 0 ? 0.6 : -0.6;
          break;
        case "triangle":
          sample = (2 / Math.PI) * Math.asin(Math.sin(phase));
          break;
        default:
          noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
          sample = (noise / 2147483648 - 1) * Math.sin(phase * 0.2 + 1);
      }
      const envelope = Math.min(1, i / fade, (length - i) / fade) * (1 - progress * 0.35);
      out[offset + i] = sample * note.gain * envelope;
    }
    offset += length;
  });
  return out;
};

/** Mono 16-bit PCM WAV bytes for the samples. */
export const encodeWav = (samples: Float32Array, sampleRate = SAMPLE_RATE): ArrayBuffer => {
  const bytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + bytes);
  const view = new DataView(buffer);
  const text = (at: number, value: string): void => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(at + i, value.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, bytes, true);
  samples.forEach((value, i) => {
    const clamped = Math.max(-1, Math.min(1, value));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  });
  return buffer;
};

export interface Decoder {
  decodeAudioData(data: ArrayBuffer): Promise<unknown>;
}

/** An offline context decodes without needing a user gesture. Null where WebAudio is missing. */
export const defaultDecoder = (): Decoder | null => {
  const Offline = (
    globalThis as { OfflineAudioContext?: new (c: number, l: number, r: number) => Decoder }
  ).OfflineAudioContext;
  return Offline ? new Offline(1, 1, SAMPLE_RATE) : null;
};

/**
 * Makes every sound in code and hands it to the kit audio manager. Returns how many sounds were
 * registered (zero where WebAudio is missing). Safe to call once at start-up.
 */
export const installSfx = async (
  audio: Pick<AudioManager, "addBuffer">,
  decoder: Decoder | null = defaultDecoder(),
): Promise<number> => {
  if (!decoder) return 0;
  let installed = 0;
  for (const id of SFX_IDS) {
    try {
      const wav = encodeWav(renderNotes(SFX_NOTES[id]));
      audio.addBuffer(id, await decoder.decodeAudioData(wav));
      installed += 1;
    } catch {
      // A sound that fails to decode stays silent; the game still plays.
    }
  }
  return installed;
};
