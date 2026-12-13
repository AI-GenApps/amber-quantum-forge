import { readFileSync } from "node:fs";
import { join } from "node:path";

export const APP_DIR = join(import.meta.dirname, "..", "..");
export const REPO_ROOT = join(APP_DIR, "..", "..");
export const KB_DIR = join(REPO_ROOT, ".agents", "games", "element-forge");
export const IOS_APP_DIR = join(APP_DIR, "ios", "App");

export const read = (...parts: string[]): string => readFileSync(join(...parts), "utf8");

/** The value of `key` in a flat XML plist (string, true or false), or undefined. */
export const plistValue = (plist: string, key: string): string | undefined => {
  const match = new RegExp(
    `<key>${key}</key>\\s*<(string|true|false)\\s*/?>(?:([^<]*)</string>)?`,
  ).exec(plist);
  if (!match) return undefined;
  return match[1] === "string" ? match[2] : match[1];
};
