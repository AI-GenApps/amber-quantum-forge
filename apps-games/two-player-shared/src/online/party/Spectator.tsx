import { lazy } from "../../i18n/lazy";
export const Spectator = lazy(() =>
  import("./PublicBoard").then((m) => ({ default: m.PublicBoard })),
);
