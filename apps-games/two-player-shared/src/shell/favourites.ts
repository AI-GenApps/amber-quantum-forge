import type { SaveSchema } from "@web-games/kit";

/** The games the players have hearted, by slug. Kept on this device like settings and the tally. */
export interface Favourites {
  slugs: readonly string[];
}

export const FAVOURITES_KEY = "duo-arcade.favourites";

export const favouritesSchema: SaveSchema<Favourites> = {
  key: FAVOURITES_KEY,
  version: 1,
  defaults: () => ({ slugs: [] }),
  parse(data) {
    if (typeof data !== "object" || data === null) return null;
    const { slugs } = data as { slugs?: unknown };
    if (!Array.isArray(slugs)) return null;
    return {
      slugs: [...new Set(slugs.filter((slug): slug is string => typeof slug === "string"))],
    };
  },
};

export const toggleFavourite = (favourites: Readonly<Favourites>, slug: string): Favourites => ({
  slugs: favourites.slugs.includes(slug)
    ? favourites.slugs.filter((other) => other !== slug)
    : [...favourites.slugs, slug],
});
