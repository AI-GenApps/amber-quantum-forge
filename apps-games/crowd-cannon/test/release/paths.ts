import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const APP_DIR = join(import.meta.dirname, "..", "..");
export const REPO_ROOT = join(APP_DIR, "..", "..");
export const KB_DIR = join(REPO_ROOT, ".agents", "games", "crowd-cannon");
export const ANDROID_DIR = join(APP_DIR, "android");
export const ANDROID_RES = join(ANDROID_DIR, "app/src/main/res");
export const IOS_DIR = join(APP_DIR, "ios");
export const IOS_APP = join(IOS_DIR, "App/App");

export const read = (...parts: string[]): string => readFileSync(join(...parts), "utf8");

/** Tracked and untracked-but-not-ignored files below a platform folder, as git would commit them. */
export function committedFiles(folder: "android" | "ios"): string[] {
  const out = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", folder],
    { cwd: APP_DIR, encoding: "utf8" },
  );
  return out.split("\n").filter((line) => line !== "");
}
