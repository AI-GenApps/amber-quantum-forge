import type { Size } from "@web-games/two-player-core";

export const HEAD = 40;
/** The vault is drawn in a 160 by 130 box. */
export const VAULT_W = 160;
export const VAULT_H = 130;
/** Where the gem sits inside that box. */
export const GEM_AT = { x: 80, y: 40 };

export interface GemLayout {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly vaultTop: number;
  /** Gem centre on the seat. */
  readonly gemX: number;
  readonly gemY: number;
  /** The fingertip of the resting hand, and where it reaches when it lunges. */
  readonly restY: number;
  readonly reachY: number;
}

/** The vault sits high in the half (near the centre strip), the hand reaches up from the bottom edge. */
export const gemLayout = ({ width, height }: Size): GemLayout => {
  const scale = Math.max(0.7, Math.min(1.15, width / 340, (height - HEAD - 150) / VAULT_H));
  const vaultTop = HEAD + 6;
  const gemX = width / 2;
  const gemY = vaultTop + GEM_AT.y * scale;
  const restY = Math.max(vaultTop + VAULT_H * scale + 56, height - 96);
  return { width, height, scale, vaultTop, gemX, gemY, restY, reachY: gemY + 8 };
};

export type HandState = "idle" | "lunge" | "dropped";
