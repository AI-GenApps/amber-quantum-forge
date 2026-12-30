import { lazy } from "preact/compat";
export const Spectator = lazy(() =>
  import("./PublicBoard").then((m) => ({ default: m.PublicBoard })),
);
