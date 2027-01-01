import type { Seat as BeatSide, MatchMode, Size } from "@web-games/two-player-core";
import {
  type BeatView,
  type Flash,
  type Judgement,
  type Lane,
  SCROLL_TICKS,
} from "@web-games/two-player-core/games/109-beat-match";
import { fill } from "../../i18n";
import { opponentName, sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

/** Height of the band at the top of the seat that holds the score and the song bar. */
const HUD_HEIGHT = 46;
/** Pads are at least this many points wide and tall (the rules ask for 120). */
const PAD_MIN = 120;
/** Steps a pad flash and the judgement word stay lit. */
const FLASH_TICKS = 16;
const WORD_TICKS = 34;
const EDGE = 12;
const GAP = 10;

export interface Stage {
  readonly width: number;
  readonly height: number;
  readonly padSize: number;
  readonly padTop: number;
  /** Centre of a lane. */
  readonly laneX: readonly [number, number];
  /** Vertical centre of the pads, where a note is on the beat. */
  readonly hitY: number;
  /** Where a note appears at the far edge. */
  readonly startY: number;
}

/**
 * The seat's frame in pixels: two big pads side by side at the thumb edge (at least 120 points
 * square, wider when the seat is), the notes' lane above them. A very short seat shrinks the pads
 * to what fits; the floor is only ever missed on screens the shell does not target.
 */
export const stageFrame = ({ width, height }: Size): Stage => {
  const w = Math.max(240, width);
  const h = Math.max(300, height);
  const wide = (w - 2 * EDGE - GAP) / 2;
  const padSize = Math.max(PAD_MIN, Math.min(wide, h * 0.34, 168));
  const padTop = h - EDGE - padSize;
  const left = w / 2 - GAP / 2 - padSize / 2;
  const right = w / 2 + GAP / 2 + padSize / 2;
  return {
    width: w,
    height: h,
    padSize,
    padTop,
    laneX: [left, right],
    hitY: padTop + padSize / 2,
    startY: HUD_HEIGHT + 22,
  };
};

/** Vertical position of a note `eta` steps before the beat: far edge at SCROLL_TICKS, pad centre at 0. */
export const noteY = (stage: Stage, eta: number): number => {
  const travelled = 1 - Math.max(-12, Math.min(SCROLL_TICKS, eta)) / SCROLL_TICKS;
  return stage.startY + (stage.hitY - stage.startY) * travelled;
};

/** True while a flash is fresh enough to show on its pad. */
export const flashAge = (flash: Flash | null, tick: number): number | null => {
  if (!flash) return null;
  const age = tick - flash.tick;
  return age >= 0 && age < FLASH_TICKS ? age : null;
};

export type PadTone = "idle" | "perfect" | "good" | "bad" | "locked";

const BAD: ReadonlySet<Judgement> = new Set(["early", "late", "miss", "wrong"]);

export const padTone = (locked: number, flash: Flash | null, tick: number): PadTone => {
  if (locked > 0) return "locked";
  if (flashAge(flash, tick) === null || !flash) return "idle";
  if (flash.judgement === "perfect") return "perfect";
  return BAD.has(flash.judgement) ? "bad" : "good";
};

export interface Word {
  readonly judgement: Judgement;
  readonly lane: Lane;
  readonly text: string;
}

/** The newest judgement on either pad, while it is still fresh. */
export const latestWord = (view: BeatView): Word | null => {
  let best: { flash: Flash; lane: Lane } | null = null;
  for (const lane of [0, 1] as const) {
    const flash = view.lanes[lane].flash;
    if (flash && (!best || flash.tick >= best.flash.tick)) best = { flash, lane };
  }
  if (!best || view.tick - best.flash.tick >= WORD_TICKS || view.tick < best.flash.tick) {
    return null;
  }
  return {
    judgement: best.flash.judgement,
    lane: best.lane,
    text: messageText.words[best.flash.judgement],
  };
};

/** Fraction of the song played, 0 to 1. */
export const songProgress = (view: BeatView): number =>
  view.endTick <= 0 ? 0 : Math.max(0, Math.min(1, view.tick / view.endTick));

/** Words under the points: what this seat is doing right now. */
export const beatLabel = (
  view: BeatView,
  countdown: boolean,
  isBot: boolean,
  mode: MatchMode,
  seat: BeatSide,
): string => {
  if (view.result !== null) {
    if (view.result === "draw") return playText.deadHeat;
    return view.result === view.you
      ? sideText(mode, seat, messageText.youBeat, messageText.beat)
      : fill(messageText.beat, { name: opponentName(mode, seat) });
  }
  if (isBot) return playText.botPlays;
  if (countdown || view.tick < 60) return messageText.tapPads;
  return view.streak >= 3 ? fill(messageText.streak, { count: view.streak }) : messageText.tap;
};

/** Equaliser bar heights (0 to 1) that rise with points; they sway with the beat unless motion is reduced. */
export const equaliser = (points: number, tick: number, still: boolean): readonly number[] => {
  const base = Math.min(1, points / 60);
  return Array.from({ length: 9 }, (_, i) => {
    const sway = still ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.16 + i * 1.3);
    return Math.max(0.06, Math.min(1, base * (0.55 + 0.45 * sway) + 0.06));
  });
};
