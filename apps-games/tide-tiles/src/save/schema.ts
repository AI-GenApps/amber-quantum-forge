import type { Migration, SaveSchema } from "@web-games/kit";
import { core, SAVE_VERSION } from "@web-games/tide-tiles-core";
import type { Save } from "./types";

/**
 * The core save under a kit envelope. The core migrates its own old versions inside `validateSave`
 * (by the `version` field), so every envelope step is the identity.
 */
const migrations: Record<number, Migration> = {};
for (let from = 1; from < SAVE_VERSION; from += 1) migrations[from] = (data) => data;

export const saveSchema: SaveSchema<Save> = {
  key: "tide-tiles.save",
  version: SAVE_VERSION,
  defaults: core.emptySave,
  migrations,
  parse: (data) => {
    const result = core.validateSave(data);
    return result.ok ? result.value : null;
  },
};
