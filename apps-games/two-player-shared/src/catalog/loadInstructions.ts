import type { CatalogEntry } from "./types";

export const { instructions } = await import("./instructions").catch((error: unknown) => {
  console.warn("Using catalog rules because instructions could not load", error);
  return { instructions: (entry: CatalogEntry | undefined) => entry?.steps };
});
