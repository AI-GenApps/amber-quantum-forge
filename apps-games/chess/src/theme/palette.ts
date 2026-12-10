/** "D · Shatranj Royale" palette (epic 26, decision E26-1). */
export const PALETTE = {
  indigo: "#17153A",
  panel: "#221F52",
  panelRaised: "#2B2866",
  border: "#3A357A",
  edge: "#7A73C4",
  saffron: "#F2A93B",
  saffronHigh: "#FFC86B",
  ivory: "#F4EBDD",
  muted: "#B6B0D9",
  jade: "#3F7A68",
  boardIvory: "#EFE6D2",
  gold: "#C98A2B",
  goldLight: "#E0B25C",
  selection: "#8E7BD6",
  lastLight: "#F3D58E",
  lastDark: "#B58F3A",
  danger: "#FF8F7A",
  success: "#7FD1AE",
} as const;

export type PaletteName = keyof typeof PALETTE;
