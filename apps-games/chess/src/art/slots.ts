import type { ComponentType } from "preact";
import { AppIcon, BACKDROP_SCENES, DailyMedallion, KeyArt, type SceneProps } from "./fallbacks";
import { makePortrait } from "./portraits";

export const SLOT_IDS = [
  "icon",
  "key-art",
  "backdrop-studio",
  "backdrop-parlor",
  "backdrop-library",
  "backdrop-tournament",
  "portrait-novice",
  "portrait-club",
  "portrait-tactician",
  "portrait-candidate",
  "portrait-master",
  "daily-medallion",
  "feature-graphic",
] as const;

export type SlotId = (typeof SLOT_IDS)[number];

export interface ArtSlot {
  readonly id: SlotId;
  readonly file: string;
  readonly width: number;
  readonly height: number;
  readonly inApp: boolean;
  readonly Fallback: ComponentType<SceneProps>;
}

const slot = (
  id: SlotId,
  width: number,
  height: number,
  Fallback: ComponentType<SceneProps>,
  inApp = true,
): ArtSlot => ({ id, file: `${id}.webp`, width, height, inApp, Fallback });

export const ART_SLOTS: readonly ArtSlot[] = [
  slot("icon", 48, 48, AppIcon, false),
  slot("key-art", 0, 0, KeyArt),
  slot("backdrop-studio", 0, 0, BACKDROP_SCENES.studio),
  slot("backdrop-parlor", 0, 0, BACKDROP_SCENES.parlor),
  slot("backdrop-library", 0, 0, BACKDROP_SCENES.library),
  slot("backdrop-tournament", 0, 0, BACKDROP_SCENES.tournament),
  slot("portrait-novice", 96, 128, makePortrait("P", 0)),
  slot("portrait-club", 96, 128, makePortrait("O", 1)),
  slot("portrait-tactician", 96, 128, makePortrait("R", 2)),
  slot("portrait-candidate", 96, 128, makePortrait("I", 3)),
  slot("portrait-master", 96, 128, makePortrait("C", 4)),
  slot("daily-medallion", 120, 120, DailyMedallion),
  slot("feature-graphic", 0, 0, KeyArt, false),
];

export const PORTRAIT_SLOTS = {
  pip: "portrait-novice",
  odette: "portrait-club",
  ravi: "portrait-tactician",
  ingrid: "portrait-candidate",
  cordelia: "portrait-master",
} as const satisfies Record<string, SlotId>;

const discovered = import.meta.glob<string>("./files/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const urlByFile = new Map<string, string>(
  Object.entries(discovered).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]),
);

export type SlotSource =
  | { readonly kind: "file"; readonly url: string; readonly slot: ArtSlot }
  | { readonly kind: "fallback"; readonly slot: ArtSlot };

const getSlot = (id: SlotId): ArtSlot => ART_SLOTS.find((entry) => entry.id === id) as ArtSlot;

export const resolveSlot = (
  id: SlotId,
  files: ReadonlyMap<string, string> = urlByFile,
): SlotSource => {
  const entry = getSlot(id);
  const url = files.get(entry.file);
  return url === undefined ? { kind: "fallback", slot: entry } : { kind: "file", url, slot: entry };
};

export const bundledArtUrls = (files: ReadonlyMap<string, string> = urlByFile): string[] =>
  ART_SLOTS.filter((entry) => entry.inApp)
    .map((entry) => files.get(entry.file))
    .filter((url): url is string => url !== undefined);
