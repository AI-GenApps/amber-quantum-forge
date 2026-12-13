import { join } from "node:path";

export const APP_DIR = join(import.meta.dirname, "..", "..");
export const REPO_ROOT = join(APP_DIR, "..", "..");
export const KB_DIR = join(REPO_ROOT, ".agents", "games", "merge-trails");
export const IOS_APP_DIR = join(APP_DIR, "ios", "App");
export const ANDROID_DIR = join(APP_DIR, "android");
