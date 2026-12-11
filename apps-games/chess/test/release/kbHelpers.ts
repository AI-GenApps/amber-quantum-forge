import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SLOT_IDS } from "../../src/art/slots";
import { APP_DIR, KB_DIR } from "./paths";

export const FILES = [
  "README.md",
  "product.md",
  "economy.md",
  "content-plan.md",
  "store-listing.md",
  "assets-index.md",
  "decisions-log.md",
  "open-questions.md",
] as const;

export const kb = (name: string): string => readFileSync(join(KB_DIR, name), "utf8");
export const sha256 = (path: string): string =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

export const quickFacts = (): Map<string, string> => {
  const facts = new Map<string, string>();
  for (const line of kb("README.md").split("\n")) {
    const match = /^\| (.+?) \| (.+) \|$/.exec(line);
    if (match && !match[1]?.startsWith("---") && !match[1]?.startsWith("[")) {
      facts.set((match[1] ?? "").trim(), (match[2] ?? "").trim());
    }
  }
  return facts;
};

export const fact = (label: string): string => {
  const value = quickFacts().get(label);
  if (value === undefined) throw new Error(`README quick fact missing: ${label}`);
  return value;
};

export const packageVersion = (name: string): string => {
  const pkg = JSON.parse(readFileSync(join(APP_DIR, "package.json"), "utf8")) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };
  return pkg.dependencies[name] ?? pkg.devDependencies[name] ?? "";
};

export interface SlotRow {
  id: string;
  status: string;
}

export const slotRows = (): SlotRow[] =>
  kb("assets-index.md")
    .split("\n")
    .filter((line) => /^\| `[a-z-]+` \|.*\|$/.test(line))
    .map((line) => line.split("|").map((cell) => cell.trim()))
    .filter((cells) =>
      (SLOT_IDS as readonly string[]).includes((cells[1] ?? "").replaceAll("`", "")),
    )
    .map((cells) => ({ id: (cells[1] ?? "").replaceAll("`", ""), status: cells[4] ?? "" }));
