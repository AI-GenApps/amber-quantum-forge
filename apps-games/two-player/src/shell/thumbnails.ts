/**
 * Home screen thumbnails. Drop an image at `./thumbs/<slug>.webp` (or .png / .jpg) and the game's
 * card uses it; a game without one shows a placeholder. Images are bundled, so this works offline.
 */
const FILES = import.meta.glob<string>("./thumbs/*.{webp,png,jpg}", {
  eager: true,
  query: "?url",
  import: "default",
});

const BY_SLUG: ReadonlyMap<string, string> = new Map(
  Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]),
);

export const thumbnailFor = (slug: string): string | null => BY_SLUG.get(slug) ?? null;
