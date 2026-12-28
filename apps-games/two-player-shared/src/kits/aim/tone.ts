import type { Seat } from "@web-games/two-player-core";

/** Seat colours for the aim meters: coral for seat 1, blue for seat 2, butter when neutral. */
export type AimTone = Seat | "neutral";

const COLOURS: Readonly<Record<AimTone, string>> = {
  p1: "var(--duo-red, #ff6b57)",
  p2: "var(--duo-blue, #4f9dff)",
  neutral: "var(--duo-butter, #ffd166)",
};

export const toneColour = (tone: AimTone): string => COLOURS[tone];

export const TRACK = "var(--wg-color-border, #363a6b)";
export const INK = "var(--duo-ink, #14162b)";
export const PAPER = "var(--duo-paper, #f4f1fa)";
