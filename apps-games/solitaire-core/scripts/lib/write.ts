import { existsSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ALL_KEYS, CHUNK_SIZE, CONTENT_DIR, constName } from "./keys";

export interface Cert {
  readonly seed: number;
  readonly moves: string;
}

export type Catalogue = Record<string, Cert[]>;

const chunkName = (key: string, index: number): string => `certified-${key}-${index}`;

const removeStale = (key: string): void => {
  for (const file of readdirSync(CONTENT_DIR)) {
    if (file.startsWith(`certified-${key}-`) && file.endsWith(".ts")) {
      unlinkSync(join(CONTENT_DIR, file));
    }
  }
};

const chunkConst = (key: string, index: number): string => `${constName(key)}_${index}`;

const writeChunks = (key: string, certs: readonly Cert[]): number => {
  removeStale(key);
  let chunks = 0;
  for (let at = 0; at < certs.length; at += CHUNK_SIZE) {
    const lines = certs
      .slice(at, at + CHUNK_SIZE)
      .map((cert) => `  [${cert.seed}, "${cert.moves}"],`);
    const body = [
      `import type { CertifiedEntry } from "../certified-types";`,
      "",
      `export const ${chunkConst(key, chunks)}: readonly CertifiedEntry[] = [`,
      ...lines,
      "];",
      "",
    ];
    writeFileSync(join(CONTENT_DIR, `${chunkName(key, chunks)}.ts`), body.join("\n"));
    chunks++;
  }
  return chunks;
};

const aggregator = (variant: string, counts: Readonly<Record<string, number>>): string => {
  const keys = ALL_KEYS.filter((target) => target.variant === variant).map((target) => target.key);
  const imports: string[] = [];
  const exports: string[] = [];
  for (const key of keys) {
    const parts: string[] = [];
    for (let i = 0; i < (counts[key] ?? 0); i++) {
      imports.push(`import { ${chunkConst(key, i)} } from "./${chunkName(key, i)}";`);
      parts.push(`...${chunkConst(key, i)}`);
    }
    exports.push(
      `export const ${constName(key)}: readonly CertifiedEntry[] = [${parts.join(", ")}];`,
    );
  }
  return [
    `import type { CertifiedEntry } from "../certified-types";`,
    ...imports,
    "",
    ...exports,
    "",
  ].join("\n");
};

const seedsFile = (catalogue: Catalogue, scanned: Readonly<Record<string, number>>): string => {
  const lines = ["export const CERTIFIED_SEEDS: Readonly<Record<string, readonly number[]>> = {"];
  for (const target of ALL_KEYS) {
    const seeds = (catalogue[target.key] ?? []).map((cert) => cert.seed);
    lines.push(`  "${target.key}": [${seeds.join(", ")}],`);
  }
  lines.push("};", "", "export const SCANNED_THROUGH: Readonly<Record<string, number>> = {");
  for (const target of ALL_KEYS) lines.push(`  "${target.key}": ${scanned[target.key] ?? 0},`);
  lines.push("};", "");
  return lines.join("\n");
};

export const writeCatalogue = (
  catalogue: Catalogue,
  scanned: Readonly<Record<string, number>>,
): void => {
  const counts: Record<string, number> = {};
  for (const target of ALL_KEYS) {
    const certs = catalogue[target.key] ?? [];
    counts[target.key] = writeChunks(target.key, certs);
  }
  for (const variant of ["klondike", "spider", "freecell"]) {
    writeFileSync(join(CONTENT_DIR, `certified-${variant}.ts`), aggregator(variant, counts));
  }
  writeFileSync(join(CONTENT_DIR, "seeds.ts"), seedsFile(catalogue, scanned));
};

export const hasContent = (): boolean => existsSync(join(CONTENT_DIR, "seeds.ts"));
