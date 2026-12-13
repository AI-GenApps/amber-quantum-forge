import type { Mode } from "../game/types";

export interface GameRoute {
  readonly mode: Mode;
  /** Classic only: continue the saved run instead of starting a new one. */
  readonly resume: boolean;
}

export type Routes = {
  boot: undefined;
  onboarding: undefined;
  home: undefined;
  game: GameRoute;
  daily: undefined;
  stats: undefined;
  settings: undefined;
  howto: undefined;
  credits: undefined;
};

export type RouteName = keyof Routes;
