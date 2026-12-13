import { MAX_TIER } from "@web-games/hex-hive-core";
import type { ComponentType } from "preact";
import { AppIcon, BoardBackdrop, DailyMedallion, KeyArt, type SceneProps } from "./fallbacks";

/** One art slot per tier of the tile set, plus the scenes. File names are `<slot id>.webp` or `.png`. */
export const TILE_SLOT_IDS = Array.from({ length: MAX_TIER }, (_, index) => `tile-${index + 1}`);

export const SCENE_SLOT_IDS = ["app-icon", "key-art", "board-backdrop", "daily-medallion"] as const;
export type SceneSlotId = (typeof SCENE_SLOT_IDS)[number];

export const SCENES: Readonly<Record<SceneSlotId, ComponentType<SceneProps>>> = {
  "app-icon": AppIcon,
  "key-art": KeyArt,
  "board-backdrop": BoardBackdrop,
  "daily-medallion": DailyMedallion,
};

const discovered = import.meta.glob<string>("./files/*.{webp,png}", {
  eager: true,
  query: "?url",
  import: "default",
});

/** Bundled art by slot id (file name without extension). Empty until the art milestone lands. */
export const BUNDLED_ART: ReadonlyMap<string, string> = new Map(
  Object.entries(discovered).map(([path, url]) => [
    path.slice(path.lastIndexOf("/") + 1).replace(/\.(webp|png)$/, ""),
    url,
  ]),
);

export type SlotSource =
  | { readonly kind: "file"; readonly url: string }
  | { readonly kind: "fallback" };

/** The bundled file for a slot, or the code-drawn fallback when the slot has no file. */
export const resolveSlot = (
  id: string,
  files: ReadonlyMap<string, string> = BUNDLED_ART,
): SlotSource => {
  const url = files.get(id);
  return url === undefined ? { kind: "fallback" } : { kind: "file", url };
};
