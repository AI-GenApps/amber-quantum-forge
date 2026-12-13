export interface Cosmetic {
  readonly id: string;
  readonly name: string;
  readonly stars: number;
}

export const TABLE_THEMES: readonly Cosmetic[] = [
  { id: "lamplit-teal", name: "Lamplit Teal", stars: 0 },
  { id: "paper-day", name: "Paper Day", stars: 0 },
  { id: "plum-velvet", name: "Plum Velvet", stars: 15 },
  { id: "slate-linen", name: "Slate Linen", stars: 40 },
  { id: "walnut-dusk", name: "Walnut Dusk", stars: 80 },
];

export const CARD_BACKS: readonly Cosmetic[] = [
  { id: "brass-lattice", name: "Brass Lattice", stars: 0 },
  { id: "moth-wing", name: "Moth Wing", stars: 10 },
  { id: "tidepool", name: "Tidepool", stars: 30 },
  { id: "quilt", name: "Quilt", stars: 60 },
  { id: "constellation", name: "Constellation", stars: 100 },
];

export const CARD_FACES: readonly Cosmetic[] = [
  { id: "parchment", name: "Parchment", stars: 0 },
  { id: "ink-and-ember", name: "Ink and Ember", stars: 0 },
  { id: "four-colour", name: "Four-colour suits", stars: 0 },
];

export const DEFAULT_TABLE_THEME = "lamplit-teal";
export const DEFAULT_CARD_BACK = "brass-lattice";
export const DEFAULT_CARD_FACE = "parchment";

export const STAR_RULES = { noHints: 3, fewHints: 2, manyHints: 1, fewHintsMax: 2 } as const;

export interface Medallion {
  readonly days: number;
  readonly name: string;
}

export const MEDALLIONS: readonly Medallion[] = [
  { days: 3, name: "Spark" },
  { days: 7, name: "Ember" },
  { days: 14, name: "Brass" },
  { days: 30, name: "Lantern" },
  { days: 60, name: "Hearth" },
  { days: 100, name: "Crown" },
];

export const FREEZE_CAP = 1;
export const ARCHIVE_DAYS = 30;
export const DAILY_MIN_CERTIFIED = 200;
