/**
 * Home screen thumbnails: `assets/thumbs/<slug>.webp`, made by `scripts/make-thumbnails.cjs`. A game
 * without one shows a placeholder. They ship as separate files, not inlined into the script, so the
 * grid can load them lazily; the app bundle still carries them, so this works offline.
 */
const FILES = import.meta.glob<string>("../assets/thumbs/*.{webp,svg}", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});

const BY_SLUG: ReadonlyMap<string, string> = new Map(
  Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]),
);

export const thumbnailFor = (slug: string): string | null => BY_SLUG.get(slug) ?? null;
