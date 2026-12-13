import type { DealSpec, VariantId } from "@web-games/solitaire-core";

export interface GameParams {
  readonly deal: DealSpec;
  /** `YYYY-MM-DD` of the daily deal being played, or null for free play. */
  readonly dailyDate: string | null;
  /** True when the saved game of this variant should be resumed. */
  readonly resume: boolean;
}

export type Routes = {
  boot: undefined;
  onboarding: undefined;
  home: undefined;
  picker: { readonly variant: VariantId } | undefined;
  game: GameParams;
  daily: undefined;
  stats: undefined;
  collection: undefined;
  settings: undefined;
  howto: { readonly variant: VariantId } | undefined;
  credits: undefined;
  account: undefined;
  leaderboard: { readonly variant: VariantId; readonly date: string } | undefined;
};

export type RouteName = keyof Routes;
