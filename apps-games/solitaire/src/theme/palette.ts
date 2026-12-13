/** Art-direction palette (`.agents/games/solitaire/art-direction.md`). */
export const PALETTE = {
  deepTeal: "#0F2E35",
  tealCloth: "#174651",
  tealShadow: "#0A2026",
  parchment: "#FBF5E6",
  parchmentShade: "#EADFC4",
  cardEdge: "#C9BC9C",
  ink: "#1E2230",
  ember: "#A8321F",
  brass: "#D9A441",
  brassLight: "#F0CB7A",
  brassDeep: "#8A6420",
  linen: "#F2EBDD",
  mist: "#A9BDBF",
  moss: "#7FC8A0",
  rust: "#FF8F7A",
  tide: "#6FD3D0",
  white: "#FFFFFF",
  tideBlue: "#25649F",
  mossGreen: "#236B4A",
} as const;

export type SuitColours = readonly [
  clubs: string,
  diamonds: string,
  hearts: string,
  spades: string,
];

export interface FaceStyle {
  readonly id: string;
  readonly card: string;
  readonly shade: string;
  readonly edge: string;
  readonly suits: SuitColours;
  readonly ink: string;
}

export const FACE_STYLES: Readonly<Record<string, FaceStyle>> = {
  parchment: {
    id: "parchment",
    card: PALETTE.parchment,
    shade: PALETTE.parchmentShade,
    edge: PALETTE.cardEdge,
    suits: [PALETTE.ink, PALETTE.ember, PALETTE.ember, PALETTE.ink],
    ink: PALETTE.ink,
  },
  "ink-and-ember": {
    id: "ink-and-ember",
    card: PALETTE.white,
    shade: "#EDEDED",
    edge: "#6B6F7A",
    suits: ["#000000", "#B3261E", "#B3261E", "#000000"],
    ink: "#000000",
  },
  "four-colour": {
    id: "four-colour",
    card: PALETTE.parchment,
    shade: PALETTE.parchmentShade,
    edge: PALETTE.cardEdge,
    suits: [PALETTE.mossGreen, PALETTE.tideBlue, PALETTE.ember, PALETTE.ink],
    ink: PALETTE.ink,
  },
};

export const faceStyle = (id: string, highContrast: boolean): FaceStyle => {
  if (highContrast) return FACE_STYLES["ink-and-ember"] as FaceStyle;
  return FACE_STYLES[id] ?? (FACE_STYLES.parchment as FaceStyle);
};
