import { defaultSave } from "./defaults";
import { MIGRATIONS } from "./migrations";
import { SAVE_KEY, SAVE_VERSION, type SolitaireSave } from "./types";
import { parseSave } from "./validate";

export { defaultSave, defaultSettings } from "./defaults";
export { MIGRATIONS, migrateSaveData, migrateV1ToV2 } from "./migrations";
export * from "./types";
export { COSMETIC_IDS, parseSave, readSavedGame, validateSave } from "./validate";

export interface SaveSchemaShape<T> {
  readonly key: string;
  readonly version: number;
  readonly defaults: () => T;
  readonly migrations: Readonly<Record<number, (data: unknown) => unknown>>;
  readonly parse: (data: unknown) => T | null;
}

export const saveSchema: SaveSchemaShape<SolitaireSave> = {
  key: SAVE_KEY,
  version: SAVE_VERSION,
  defaults: defaultSave,
  migrations: MIGRATIONS,
  parse: parseSave,
};
