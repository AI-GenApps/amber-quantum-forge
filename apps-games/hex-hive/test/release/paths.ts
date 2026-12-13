import { join } from "node:path";

export const APP_DIR = join(import.meta.dirname, "..", "..");
export const REPO_ROOT = join(APP_DIR, "..", "..");
export const KB_DIR = join(REPO_ROOT, ".agents", "games", "hex-hive");
export const EVIDENCE_DIR = join(
  REPO_ROOT,
  ".agents",
  "resources",
  "2026-12-13",
  "merge-games",
  "hex-hive",
  "G6",
);
