import { core, type Save } from "@web-games/hex-hive-core";
import {
  createSaveStore,
  type SaveSchema,
  type SaveStore,
  type StorageAdapter,
} from "@web-games/kit";
import { type Meta, metaSchema } from "./meta";

/** Key of the core save; the G4 cloud sync reads and replaces exactly this save. */
export const SAVE_KEY = "hex-hive.save";

/**
 * The envelope version is 1; the core's own `version` field inside the data is migrated by
 * `validateSave`, so a core save bump never needs a storage migration here.
 */
export const gameSaveSchema: SaveSchema<Save> = {
  key: SAVE_KEY,
  version: 1,
  defaults: core.emptySave,
  parse: (data) => {
    const result = core.validateSave(data);
    return result.ok ? result.value : null;
  },
};

export interface Stores {
  readonly save: SaveStore<Save>;
  readonly meta: SaveStore<Meta>;
}

export const createStores = (adapter: StorageAdapter): Stores => ({
  save: createSaveStore(adapter, gameSaveSchema),
  meta: createSaveStore(adapter, metaSchema),
});
