export type GameParams =
  | { readonly kind: "level"; readonly level: number }
  | { readonly kind: "endless"; readonly size: 4 | 5 }
  | { readonly kind: "daily" }
  | { readonly kind: "resume" };

export interface Routes extends Record<string, unknown> {
  boot: undefined;
  onboarding: undefined;
  home: undefined;
  levels: undefined;
  game: GameParams;
  daily: undefined;
  stats: undefined;
  settings: undefined;
  howto: undefined;
  credits: undefined;
}
