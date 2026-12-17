import { Assets, type Renderer, Spritesheet, type SpritesheetData, type Texture } from "pixi.js";
import { atlasOf, backdropFile, imageUrl } from "../art/files";
import { drawFallback } from "./fallback";

export interface ArenaArt {
  /** The atlas frame, or a code-drawn texture when the atlas or the frame is missing. */
  frame(name: string): Texture;
  /** True when `name` came from the atlas (false: code-drawn). */
  isGenerated(name: string): boolean;
  /** The world's backdrop, or null (the scene then draws a flat dusk gradient). */
  backdrop(world: number): Texture | null;
  destroy(): void;
}

/** Picks a frame: the atlas one when present, else whatever `make` draws (cached by the caller). */
export const pickFrame = (
  frames: ReadonlyMap<string, Texture>,
  name: string,
  make: (name: string) => Texture,
): Texture => frames.get(name) ?? make(name);

const loadTexture = async (url: string | null): Promise<Texture | null> => {
  if (url === null) return null;
  try {
    return (await Assets.load<Texture>(url)) ?? null;
  } catch {
    return null;
  }
};

const loadSheet = async (id: "arena" | "meta"): Promise<Map<string, Texture>> => {
  const frames = new Map<string, Texture>();
  const data = atlasOf(id);
  const texture = await loadTexture(imageUrl(`atlas-${id}.png`));
  if (!data || !texture) return frames;
  try {
    const sheet = new Spritesheet(texture, data as unknown as SpritesheetData);
    await sheet.parse();
    for (const [name, frame] of Object.entries(sheet.textures)) frames.set(name, frame);
  } catch {
    frames.clear();
  }
  return frames;
};

/** Loads the arena atlas and backdrops; every failure falls back to code-drawn shapes. */
export const loadArenaArt = async (renderer: Renderer): Promise<ArenaArt> => {
  const sheet = await loadSheet("arena");
  const drawn = new Map<string, Texture>();
  const backdrops = new Map<number, Texture | null>();
  const make = (name: string): Texture => {
    const cached = drawn.get(name);
    if (cached) return cached;
    const shape = drawFallback(name);
    const texture = renderer.generateTexture({ target: shape.graphics, resolution: 1 });
    shape.graphics.destroy();
    drawn.set(name, texture);
    return texture;
  };
  for (const world of [1, 2, 3, 4]) {
    backdrops.set(world, await loadTexture(imageUrl(backdropFile(world))));
  }
  return {
    frame: (name) => pickFrame(sheet, name, make),
    isGenerated: (name) => sheet.has(name),
    backdrop: (world) => backdrops.get(world) ?? null,
    destroy() {
      for (const texture of drawn.values()) texture.destroy(true);
      drawn.clear();
    },
  };
};
