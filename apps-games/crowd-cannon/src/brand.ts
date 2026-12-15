/**
 * The single source of truth for the player-facing name, tagline and palette.
 * The owner confirms the final name (open question Q1); a rename edits only this file, `index.html`
 * and the registry and legal copy. Candidates: Glimmerhorn (in use), Wickfire Rally, Brightmarch.
 */
export const GAME_TITLE = "Glimmerhorn";
export const GAME_TAGLINE = "Blow the horn. Light the way. Topple the Murk.";

/** Palette tokens of the original "dusk lantern" look (see `.agents/games/crowd-cannon/product.md`). */
export const PALETTE = {
  night: "#0F1230",
  nightRaised: "#1A1F4A",
  ink: "#070920",
  warm: "#FFB84D",
  cool: "#4DD8D0",
  murk: "#7A4DCB",
  danger: "#FF5A6E",
  text: "#F4F1FF",
  textMuted: "#B7B4D9",
} as const;

export const GAME_BACKGROUND = PALETTE.night;
