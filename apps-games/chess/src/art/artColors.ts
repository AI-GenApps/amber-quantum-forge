import { PALETTE } from "../theme/palette";

const themed = (name: string, fallback: string): string => `var(${name}, ${fallback})`;

/**
 * Colours of the code-drawn art. Each one reads the active app theme's `--ch-*` variable and
 * falls back to the Shatranj Royale value, so the art follows the theme without any prop.
 */
export const ART = {
  ground: themed("--ch-indigo", PALETTE.indigo),
  accent: themed("--ch-saffron", PALETTE.saffron),
  gold: themed("--ch-gold", PALETTE.gold),
  goldLight: themed("--ch-gold-light", PALETTE.goldLight),
  ivory: themed("--ch-ivory", PALETTE.ivory),
  disc: themed("--ch-disc-dark", PALETTE.panel),
  discLight: themed("--ch-disc-light", "#3A367F"),
  emblemField: themed("--ch-emblem-field", "#34307F"),
  whiteFill: themed("--ch-white-fill", "#F7EFD9"),
  blackFill: themed("--ch-black-fill", "#2A2672"),
  blackStroke: themed("--ch-black-stroke", "#F0D49A"),
} as const;

/** Backdrop scene colours: the theme's tint when it sets one, else the scene's own tone. */
export const backdropVar = (name: "top" | "bottom" | "accent", fallback: string): string =>
  themed(`--ch-bd-${name}`, fallback);
