/** What a battle is: a campaign level, today's daily (scored or practice) or the dev stress level. */
export type BattleRequest =
  | { readonly kind: "level"; readonly level: number }
  | { readonly kind: "daily"; readonly scored: boolean }
  | { readonly kind: "stress" };

export interface Routes extends Record<string, unknown> {
  boot: undefined;
  onboarding: undefined;
  home: undefined;
  map: undefined;
  loadout: { readonly level: number };
  battle: BattleRequest;
  shop: undefined;
  champions: undefined;
  base: undefined;
  daily: undefined;
  stats: undefined;
  settings: undefined;
  howto: undefined;
  credits: undefined;
}
