/**
 * The generated art, found by file name so a slot that is missing (or not yet delivered) simply
 * returns null and the code-drawn fallback is used instead. Nothing here is fetched from a network.
 */
export interface AtlasFrame {
  readonly frame: {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
  };
  readonly anchor?: { readonly x: number; readonly y: number };
}

export interface AtlasData {
  readonly frames: Readonly<Record<string, AtlasFrame>>;
  readonly meta: {
    readonly image: string;
    readonly size: { readonly w: number; readonly h: number };
  };
}

export type AtlasId = "arena" | "meta";

const images = import.meta.glob<string>("./files/*.{webp,png}", {
  eager: true,
  query: "?url",
  import: "default",
});
const data = import.meta.glob<AtlasData>("./files/atlas-*.json", {
  eager: true,
  import: "default",
});

const byName = (record: Record<string, unknown>): Map<string, unknown> =>
  new Map(
    Object.entries(record).map(([path, value]) => [path.slice(path.lastIndexOf("/") + 1), value]),
  );

const imageFiles = byName(images);
const atlasFiles = byName(data);

/** URL of a bundled image such as `key-art.webp`, or null when the slot has no file. */
export const imageUrl = (
  name: string,
  files: ReadonlyMap<string, unknown> = imageFiles,
): string | null => {
  const url = files.get(name);
  return typeof url === "string" ? url : null;
};

export const atlasOf = (
  id: AtlasId,
  files: ReadonlyMap<string, unknown> = atlasFiles,
): AtlasData | null => {
  const found = files.get(`atlas-${id}.json`);
  return typeof found === "object" && found !== null ? (found as AtlasData) : null;
};

/** Which atlas holds a frame, by the slot naming (`building-*`, `icon-*` live in the meta atlas). */
export const atlasIdOf = (frame: string): AtlasId =>
  frame.startsWith("building-") || frame.startsWith("icon-") ? "meta" : "arena";

export const backdropFile = (world: number): string => `backdrop-w${world}.webp`;
export const tileFile = (world: number): string => `tile-w${world}.webp`;
