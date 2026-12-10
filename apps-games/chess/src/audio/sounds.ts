import type { FeedbackEvent } from "../feedback/events";

export interface SoundSpec {
  readonly file: string;
  readonly volume: number;
}

export const SOUNDS: Readonly<Record<FeedbackEvent, SoundSpec>> = {
  select: { file: "select.mp3", volume: 0.55 },
  move: { file: "move.mp3", volume: 0.85 },
  capture: { file: "capture.mp3", volume: 0.9 },
  check: { file: "check.mp3", volume: 0.8 },
  castle: { file: "castle.mp3", volume: 0.8 },
  promote: { file: "promote.mp3", volume: 0.75 },
  illegal: { file: "illegal.mp3", volume: 0.55 },
  button: { file: "button.mp3", volume: 0.6 },
  sheet: { file: "sheet.mp3", volume: 0.5 },
  win: { file: "win.mp3", volume: 0.8 },
  lose: { file: "lose.mp3", volume: 0.7 },
  draw: { file: "draw.mp3", volume: 0.7 },
  "puzzle-solved": { file: "puzzle-solved.mp3", volume: 0.8 },
  "puzzle-wrong": { file: "puzzle-wrong.mp3", volume: 0.6 },
  star: { file: "star.mp3", volume: 0.7 },
  unlock: { file: "unlock.mp3", volume: 0.8 },
};

export const MUSIC_ID = "calm-loop";
export const MUSIC_FILE = "calm-loop.mp3";
export const MUSIC_BUS_VOLUME = 0.35;
export const MUSIC_FADE_MS = 1200;

export const AUDIO_BASE = "/audio/";

export const audioUrl = (file: string): string => `${AUDIO_BASE}${file}`;

export const allAudioFiles = (): readonly string[] => [
  ...Object.values(SOUNDS).map((sound) => sound.file),
  MUSIC_FILE,
];
