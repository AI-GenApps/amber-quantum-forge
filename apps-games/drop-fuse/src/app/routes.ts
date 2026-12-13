import type { Mode } from "../game/run";

export type Routes = {
  boot: undefined;
  onboarding: undefined;
  home: undefined;
  game: { mode: Mode };
  daily: undefined;
  stats: undefined;
  settings: undefined;
  howto: undefined;
  credits: undefined;
};
