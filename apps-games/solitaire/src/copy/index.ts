import type { GameOptions, VariantId } from "@web-games/solitaire-core";
import { GAME_TITLE } from "../brand";

export const VARIANT_NAMES: Readonly<Record<VariantId, string>> = {
  klondike: "Klondike",
  spider: "Spider",
  freecell: "FreeCell",
};

export const VARIANT_BLURBS: Readonly<Record<VariantId, string>> = {
  klondike: "The classic patience: build four foundations from ace to king.",
  spider: "Eight runs, ten columns. Gather king-to-ace runs of one suit.",
  freecell: "Every card is face up. Four free cells and careful planning.",
};

export const optionsLabel = (options: GameOptions): string => {
  if (options.variant === "klondike") return `Draw ${options.draw}`;
  if (options.variant === "spider")
    return `${options.suits} ${options.suits === 1 ? "suit" : "suits"}`;
  return "Four free cells";
};

export const gameTitle = (options: GameOptions): string =>
  options.variant === "freecell"
    ? VARIANT_NAMES.freecell
    : `${VARIANT_NAMES[options.variant]} · ${optionsLabel(options)}`;

export const optionsKeyLabel = (key: string): string => {
  const klondike = /^klondike-d(\d)/.exec(key);
  if (klondike) return `Klondike · Draw ${klondike[1]}`;
  const spider = /^spider-s(\d)/.exec(key);
  if (spider) return `Spider · ${spider[1]} ${spider[1] === "1" ? "suit" : "suits"}`;
  return "FreeCell";
};

export const BRAND = GAME_TITLE;
