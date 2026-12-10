export const PALETTE = {
  walnut: "#2A1B12",
  walnutLight: "#4A3220",
  ivory: "#F4EBDD",
  parchment: "#E9DCC3",
  brass: "#B8893A",
  felt: "#2F5D4A",
  ember: "#C0583A",
  ink: "#1B1410",
} as const;

export type PaletteName = keyof typeof PALETTE;
