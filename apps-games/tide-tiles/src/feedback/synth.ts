import type { FeedbackEvent } from "./events";

/** One note of an event's sound: a short oscillator blip, so the app needs no audio files. */
export interface Tone {
  readonly freq: number;
  readonly ms: number;
  readonly wave: OscillatorType;
  readonly gain: number;
  readonly at?: number;
  readonly to?: number;
}

export const TONES: Readonly<Record<FeedbackEvent, readonly Tone[]>> = {
  move: [{ freq: 330, to: 290, ms: 70, wave: "sine", gain: 0.12 }],
  merge: [
    { freq: 440, ms: 90, wave: "triangle", gain: 0.16 },
    { freq: 587, ms: 120, wave: "triangle", gain: 0.14, at: 60 },
  ],
  bigMerge: [
    { freq: 392, ms: 110, wave: "triangle", gain: 0.18 },
    { freq: 523, ms: 110, wave: "triangle", gain: 0.16, at: 70 },
    { freq: 784, ms: 220, wave: "sine", gain: 0.16, at: 140 },
  ],
  tideRise: [{ freq: 196, to: 130, ms: 320, wave: "sine", gain: 0.2 }],
  tideRecede: [{ freq: 220, to: 330, ms: 300, wave: "sine", gain: 0.18 }],
  undo: [{ freq: 300, to: 220, ms: 120, wave: "triangle", gain: 0.12 }],
  illegal: [{ freq: 150, ms: 80, wave: "square", gain: 0.05 }],
  button: [{ freq: 520, ms: 40, wave: "sine", gain: 0.07 }],
  sheet: [{ freq: 400, to: 470, ms: 80, wave: "sine", gain: 0.07 }],
  win: [
    { freq: 523, ms: 140, wave: "triangle", gain: 0.18 },
    { freq: 659, ms: 140, wave: "triangle", gain: 0.18, at: 120 },
    { freq: 784, ms: 260, wave: "triangle", gain: 0.18, at: 240 },
  ],
  gameOver: [
    { freq: 330, to: 247, ms: 200, wave: "sine", gain: 0.18 },
    { freq: 247, to: 165, ms: 320, wave: "sine", gain: 0.16, at: 180 },
  ],
};

export interface Synth {
  play(event: FeedbackEvent): void;
  setEnabled(enabled: boolean): void;
  suspend(): void;
  resume(): void;
}

type Ctor = new () => AudioContext;

const defaultContext = (): AudioContext | null => {
  const scope = globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  const Context = scope.AudioContext ?? scope.webkitAudioContext;
  return Context ? new Context() : null;
};

export const createSynth = (create: () => AudioContext | null = defaultContext): Synth => {
  let ctx: AudioContext | null = null;
  let tried = false;
  let enabled = true;

  const context = (): AudioContext | null => {
    if (!tried) {
      tried = true;
      try {
        ctx = create();
      } catch {
        ctx = null;
      }
    }
    return ctx;
  };

  return {
    play(event) {
      if (!enabled) return;
      const audio = context();
      if (audio === null) return;
      try {
        if (audio.state === "suspended") void audio.resume();
        const now = audio.currentTime;
        for (const tone of TONES[event]) {
          const start = now + (tone.at ?? 0) / 1000;
          const end = start + tone.ms / 1000;
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          osc.type = tone.wave;
          osc.frequency.setValueAtTime(tone.freq, start);
          if (tone.to !== undefined) osc.frequency.linearRampToValueAtTime(tone.to, end);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(tone.gain, start + 0.01);
          gain.gain.linearRampToValueAtTime(0.0001, end);
          osc.connect(gain);
          gain.connect(audio.destination);
          osc.start(start);
          osc.stop(end + 0.02);
        }
      } catch {
        // Sound is a nicety; a failing audio stack must never break play.
      }
    },
    setEnabled(next) {
      enabled = next;
    },
    suspend() {
      void ctx?.suspend().catch(() => undefined);
    },
    resume() {
      void ctx?.resume().catch(() => undefined);
    },
  };
};
