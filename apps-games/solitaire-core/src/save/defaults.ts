import { DEFAULT_CARD_BACK, DEFAULT_CARD_FACE, DEFAULT_TABLE_THEME } from "../economy";
import { emptyStreak } from "../progress/streak";
import type { SaveSettings, SolitaireSave } from "./types";

export const defaultSettings = (): SaveSettings => ({
  sound: true,
  music: true,
  haptics: true,
  leftHanded: false,
  largeIndex: false,
  highContrast: false,
  reducedMotion: false,
  autoMove: true,
  autoComplete: true,
  showTimer: true,
  showScore: true,
  hintLevel: "full",
  tableTheme: DEFAULT_TABLE_THEME,
  cardBack: DEFAULT_CARD_BACK,
  cardFace: DEFAULT_CARD_FACE,
  klondikeDraw: 1,
  spiderSuits: 1,
  dealSource: "random",
  lastVariant: "klondike",
});

export const defaultSave = (): SolitaireSave => ({
  settings: defaultSettings(),
  stats: {},
  stars: {},
  daily: { streak: emptyStreak(), results: {} },
  games: { klondike: null, spider: null, freecell: null },
  celebratedStars: 0,
  onboardingDone: false,
});
