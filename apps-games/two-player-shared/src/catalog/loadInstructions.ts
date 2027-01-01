import type { CatalogEntry } from "./types";

/** The steps, or the full English rules when the steps cannot be downloaded. */
export const { instructions } = await import("./instructions").catch(async (error: unknown) => {
  console.warn("Using catalog rules because instructions could not load", error);
  const { RULES } = await import("./rules").catch(() => ({ RULES: {} as Record<string, string> }));
  return {
    instructions: (entry: CatalogEntry | undefined): readonly string[] | undefined => {
      const rules = entry && (entry.rules ?? RULES[entry.slug]);
      return rules ? [rules] : undefined;
    },
  };
});
