import type { Mode } from "../state/session";

export type Routes = {
  home: undefined;
  game: { readonly mode: Mode };
  daily: undefined;
  stats: undefined;
  book: undefined;
  settings: undefined;
  howto: undefined;
  credits: undefined;
};

type RouteName = keyof Routes;
