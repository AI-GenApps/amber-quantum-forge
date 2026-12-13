import type { FeedbackEvent } from "../feedback/events";
import { type Note, render, toWav } from "./synth";

export interface SoundSpec {
  readonly seconds: number;
  readonly volume: number;
  readonly notes: readonly Note[];
}

const arpeggio = (hz: readonly number[], step: number, length: number, gain: number): Note[] =>
  hz.map((value, index) => ({ hz: value, at: index * step, length, gain, wave: "triangle" }));

/** Original little synth voices: a soft thud, a bright pluck, rising arpeggios for big moments. */
export const SOUNDS: Readonly<Record<FeedbackEvent, SoundSpec>> = {
  drop: {
    seconds: 0.16,
    volume: 0.7,
    notes: [
      { hz: 150, at: 0, length: 0.16, gain: 0.8 },
      { hz: 300, at: 0, length: 0.06, gain: 0.3, wave: "triangle" },
    ],
  },
  fuse: {
    seconds: 0.3,
    volume: 0.8,
    notes: [
      { hz: 523, at: 0, length: 0.3, gain: 0.5, wave: "triangle" },
      { hz: 784, at: 0.03, length: 0.25, gain: 0.3 },
    ],
  },
  chain: { seconds: 0.45, volume: 0.8, notes: arpeggio([392, 494, 587, 784], 0.07, 0.25, 0.4) },
  milestone: {
    seconds: 0.6,
    volume: 0.75,
    notes: arpeggio([659, 880, 1175, 1568], 0.08, 0.4, 0.3),
  },
  win: {
    seconds: 0.9,
    volume: 0.85,
    notes: arpeggio([523, 659, 784, 1047, 1319], 0.11, 0.5, 0.35),
  },
  over: { seconds: 0.7, volume: 0.8, notes: arpeggio([392, 330, 262, 196], 0.12, 0.4, 0.4) },
  undo: {
    seconds: 0.2,
    volume: 0.6,
    notes: [
      { hz: 440, at: 0, length: 0.1, gain: 0.4, wave: "triangle" },
      { hz: 330, at: 0.07, length: 0.12, gain: 0.4, wave: "triangle" },
    ],
  },
  button: { seconds: 0.08, volume: 0.5, notes: [{ hz: 660, at: 0, length: 0.08, gain: 0.4 }] },
};

const SCHEME = "synth:";

export const soundUrl = (event: FeedbackEvent): string => `${SCHEME}${event}`;

/** Resolves a `synth:` url into WAV bytes, so the kit audio manager never touches the network. */
export const fetchSynth = async (url: string): Promise<ArrayBuffer> => {
  const spec = SOUNDS[url.slice(SCHEME.length) as FeedbackEvent];
  if (!url.startsWith(SCHEME) || spec === undefined) throw new Error(`unknown sound ${url}`);
  const bytes = toWav(render(spec.notes, spec.seconds));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

export const preloadSounds = async (audio: {
  load(id: string, url: string): Promise<boolean>;
}): Promise<void> => {
  await Promise.all(
    (Object.keys(SOUNDS) as FeedbackEvent[]).map((id) => audio.load(id, soundUrl(id))),
  );
};
