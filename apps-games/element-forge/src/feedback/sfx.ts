/**
 * Sounds synthesised with the Web Audio API: short tones, so the app ships no audio files and no
 * licences. Without an `AudioContext`, or with sound off, every call does nothing.
 */
export type SfxName =
  | "slide"
  | "merge"
  | "bigMerge"
  | "catalyst"
  | "discover"
  | "win"
  | "over"
  | "tap";

export interface OscillatorLike {
  type: string;
  readonly frequency: { value: number; setValueAtTime(value: number, time: number): unknown };
  connect(destination: unknown): unknown;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface GainLike {
  readonly gain: {
    value: number;
    setValueAtTime(value: number, time: number): unknown;
    exponentialRampToValueAtTime(value: number, time: number): unknown;
  };
  connect(destination: unknown): unknown;
}

export interface AudioContextLike {
  readonly state: string;
  readonly currentTime: number;
  readonly destination: unknown;
  resume(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
}

interface Note {
  readonly at: number;
  readonly hz: number;
  readonly length: number;
  readonly wave: "sine" | "triangle" | "square";
  readonly volume: number;
}

const note = (
  at: number,
  hz: number,
  length: number,
  wave: Note["wave"] = "sine",
  volume = 0.16,
): Note => ({ at, hz, length, wave, volume });

/** The notes of each sound; `merge` rises with the tier of what was forged. */
export const notesFor = (name: SfxName, tier = 0): readonly Note[] => {
  const base = 330 * 2 ** (Math.min(Math.max(tier, 0), 11) / 12);
  switch (name) {
    case "slide":
      return [note(0, 150, 0.06, "triangle", 0.07)];
    case "merge":
      return [note(0, base, 0.12, "triangle"), note(0.06, base * 1.5, 0.14, "sine", 0.12)];
    case "bigMerge":
      return [
        note(0, base, 0.14, "triangle"),
        note(0.07, base * 1.25, 0.14, "triangle"),
        note(0.14, base * 1.5, 0.22, "sine"),
      ];
    case "catalyst":
      return [note(0, 880, 0.1, "sine"), note(0.08, 1320, 0.2, "sine", 0.12)];
    case "discover":
      return [note(0, 523, 0.12), note(0.1, 659, 0.12), note(0.2, 784, 0.12), note(0.3, 1047, 0.3)];
    case "win":
      return [
        note(0, 523, 0.16, "triangle"),
        note(0.14, 659, 0.16, "triangle"),
        note(0.28, 784, 0.16, "triangle"),
        note(0.42, 1047, 0.5, "triangle"),
      ];
    case "over":
      return [
        note(0, 330, 0.2, "triangle"),
        note(0.18, 247, 0.2, "triangle"),
        note(0.36, 165, 0.45),
      ];
    default:
      return [note(0, 520, 0.05, "square", 0.05)];
  }
};

export interface Sfx {
  readonly available: boolean;
  enabled: boolean;
  play(name: SfxName, tier?: number): void;
}

export const createSfx = (
  factory: () => AudioContextLike | null = defaultContext,
  enabled = true,
): Sfx => {
  let context: AudioContextLike | null | undefined;
  const get = (): AudioContextLike | null => {
    if (context === undefined) {
      try {
        context = factory();
      } catch {
        context = null;
      }
    }
    return context;
  };
  const sfx: Sfx = {
    enabled,
    get available() {
      return get() !== null;
    },
    play(name, tier = 0) {
      if (!sfx.enabled) return;
      const audio = get();
      if (!audio) return;
      try {
        if (audio.state === "suspended") void audio.resume().catch(() => undefined);
        const start = audio.currentTime;
        for (const tone of notesFor(name, tier)) {
          const oscillator = audio.createOscillator();
          const gain = audio.createGain();
          oscillator.type = tone.wave;
          oscillator.frequency.setValueAtTime(tone.hz, start + tone.at);
          gain.gain.setValueAtTime(tone.volume, start + tone.at);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.at + tone.length);
          oscillator.connect(gain);
          gain.connect(audio.destination);
          oscillator.start(start + tone.at);
          oscillator.stop(start + tone.at + tone.length + 0.02);
        }
      } catch {
        // A browser that refuses audio is not a reason to break a move.
      }
    },
  };
  return sfx;
};

function defaultContext(): AudioContextLike | null {
  const Ctor =
    (globalThis as { AudioContext?: new () => AudioContextLike }).AudioContext ??
    (globalThis as { webkitAudioContext?: new () => AudioContextLike }).webkitAudioContext;
  return Ctor ? new Ctor() : null;
}
