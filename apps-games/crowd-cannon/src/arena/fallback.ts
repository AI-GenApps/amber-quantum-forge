import { Graphics } from "pixi.js";
import { PALETTE } from "../brand";

const hex = (css: string): number => Number.parseInt(css.slice(1), 16);
const WARM = hex(PALETTE.warm);
const COOL = hex(PALETTE.cool);
const MURK = hex(PALETTE.murk);
const INK = hex(PALETTE.ink);
const DANGER = hex(PALETTE.danger);

export interface FallbackShape {
  readonly graphics: Graphics;
  /** Texture anchor of the drawing (towers and buildings sit on their bottom edge). */
  readonly anchorY: number;
}

const eyes = (g: Graphics, y: number, spread: number): Graphics =>
  g
    .circle(64 - spread, y, 9)
    .circle(64 + spread, y, 9)
    .fill({ color: 0xffffff })
    .circle(64 - spread, y, 4)
    .circle(64 + spread, y, 4)
    .fill({ color: INK });

const CHAMPION_COLORS: Readonly<Record<string, number>> = {
  "champion-kiln-golem": 0xe4793c,
  "champion-lumen-weaver": 0xffe08a,
  "champion-sunlance-knight": 0xf2b134,
  "champion-hush-bell": 0x7db9ff,
  "champion-gale-heron": 0xb8f2e6,
};

/** The code-drawn stand-in of an art frame: flat shapes in the palette, centred in a 128 box. */
export const drawFallback = (name: string): FallbackShape => {
  const g = new Graphics();
  let anchorY = 0.5;
  if (name === "unit-glim-warm") {
    g.circle(64, 64, 52).fill({ color: WARM }).stroke({ color: 0xb36a00, width: 8 });
    g.circle(50, 48, 14).fill({ color: 0xffe3a8 });
  } else if (name === "unit-glim-cool") {
    g.poly([64, 8, 120, 64, 64, 120, 8, 64])
      .fill({ color: COOL })
      .stroke({ color: 0x167c78, width: 8 });
    g.poly([64, 28, 84, 64, 64, 80, 44, 64]).fill({ color: 0xc8fbf6 });
  } else if (name === "enemy-murkling") {
    g.ellipse(64, 70, 54, 46).fill({ color: MURK }).stroke({ color: INK, width: 6 });
    eyes(g, 62, 18);
  } else if (name === "enemy-crawler") {
    g.poly([8, 100, 24, 52, 44, 84, 64, 40, 84, 84, 104, 52, 120, 100])
      .fill({ color: MURK })
      .stroke({ color: INK, width: 6 });
    eyes(g, 84, 14);
  } else if (name === "enemy-hulk") {
    g.roundRect(14, 22, 100, 92, 26).fill({ color: 0x5a3aa0 }).stroke({ color: INK, width: 8 });
    eyes(g, 64, 22);
  } else if (name === "enemy-warden") {
    g.roundRect(18, 34, 92, 84, 22).fill({ color: 0x4a2f88 }).stroke({ color: INK, width: 8 });
    g.poly([18, 40, 30, 8, 48, 34, 64, 4, 80, 34, 98, 8, 110, 40]).fill({ color: WARM });
    eyes(g, 74, 20);
  } else if (name.startsWith("champion-")) {
    const color = CHAMPION_COLORS[name] ?? WARM;
    g.poly([64, 6, 112, 40, 100, 116, 28, 116, 16, 40])
      .fill({ color })
      .stroke({ color: INK, width: 8 });
    g.circle(64, 58, 16).fill({ color: INK });
  } else if (name.startsWith("cannon-")) {
    g.poly([64, 4, 108, 118, 20, 118]).fill({ color: 0xc89b3c }).stroke({ color: INK, width: 8 });
    g.circle(64, 96, 14).fill({ color: WARM });
  } else if (name.startsWith("tower-")) {
    anchorY = 1;
    g.poly([34, 126, 46, 20, 64, 4, 82, 20, 94, 126])
      .fill({ color: 0x3a2a78 })
      .stroke({ color: INK, width: 8 });
    g.circle(64, 48, 14).fill({ color: MURK });
  } else if (name.startsWith("gate-")) {
    const color = name.includes("cool") ? COOL : name.includes("neutral") ? 0xffffff : WARM;
    g.roundRect(4, 28, 120, 72, 18).stroke({ color, width: 10 });
    if (name.includes("negative")) g.roundRect(16, 36, 96, 12, 4).fill({ color: MURK });
  } else if (name === "barrier") {
    g.roundRect(8, 30, 112, 68, 10).fill({ color: 0x6d6a8f }).stroke({ color: INK, width: 8 });
  } else if (name.startsWith("building-")) {
    anchorY = 1;
    g.roundRect(24, 44, 80, 80, 8).fill({ color: 0x4a4f9a }).stroke({ color: INK, width: 6 });
    g.poly([14, 48, 64, 8, 114, 48]).fill({ color: MURK });
  } else if (name === "icon-gem") {
    g.poly([64, 8, 114, 44, 64, 120, 14, 44])
      .fill({ color: COOL })
      .stroke({ color: INK, width: 6 });
  } else if (name === "icon-coin") {
    g.circle(64, 64, 52).fill({ color: WARM }).stroke({ color: INK, width: 6 });
  } else {
    g.roundRect(20, 20, 88, 88, 18).fill({ color: DANGER }).stroke({ color: INK, width: 6 });
  }
  return { graphics: g, anchorY };
};
