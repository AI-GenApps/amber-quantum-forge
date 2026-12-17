import { mkdir, readdir, rm, stat } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import {
  type PlaygamaBundleEntry,
  validateEntryPath,
  validatePlaygamaEntries,
} from "./playgama-validate";

export { type PlaygamaBundleEntry, validatePlaygamaEntries } from "./playgama-validate";

const ROOT = resolve(import.meta.dir, "../..");

export const PLAYGAMA_GAMES = ["lantern-loops", "drop-fuse"] as const;
export type PlaygamaGame = (typeof PLAYGAMA_GAMES)[number];

const isPlaygamaGame = (value: string | undefined): value is PlaygamaGame =>
  PLAYGAMA_GAMES.some((game) => game === value);

const gameRoot = (game: PlaygamaGame): string => join(ROOT, "apps-games", game);

async function listFiles(root: string, directory = root): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths: string[] = [];
  for (const entry of entries) {
    const absolute = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Bundle may not contain symlinks: ${absolute}`);
    if (entry.isDirectory()) paths.push(...(await listFiles(root, absolute)));
    else if (entry.isFile()) paths.push(absolute);
  }
  return paths;
}

async function readBundleEntries(siteDir: string): Promise<PlaygamaBundleEntry[]> {
  const files = await listFiles(siteDir);
  return Promise.all(
    files.map(async (filePath) => {
      const info = await stat(filePath);
      const path = relative(siteDir, filePath).split(sep).join("/");
      const content = /\.(?:html|css|m?js|json)$/i.test(path)
        ? await Bun.file(filePath).text()
        : "";
      return { path, size: info.size, content };
    }),
  );
}

function commandResult(args: string[]): Uint8Array {
  const result = Bun.spawnSync(args, { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) {
    const detail = new TextDecoder().decode(result.stderr).trim();
    throw new Error(`${args[0]} failed${detail ? `: ${detail}` : ""}`);
  }
  return result.stdout;
}

const commandText = (args: string[]): string => new TextDecoder().decode(commandResult(args));
const commandBytes = (args: string[]): Uint8Array => commandResult(args);

export function zipEntrySizes(listing: string): ReadonlyMap<string, number> {
  const sizes = new Map<string, number>();
  for (const line of listing.split(/\r?\n/)) {
    const match = line.match(
      /^\s*(\d+)\s+(?:\d{2}-\d{2}-\d{2,4}|\d{4}-\d{2}-\d{2})\s+\d{2}:\d{2}\s+(.+?)\s*$/,
    );
    if (match) sizes.set(match[2] ?? "", Number(match[1]));
  }
  return sizes;
}

export async function validatePlaygamaZip(zipPath: string): Promise<PlaygamaBundleEntry[]> {
  const zip = Bun.file(zipPath);
  if (!(await zip.exists()) || zip.size < 4) throw new Error(`Not a ZIP archive: ${zipPath}`);
  const signature = new TextDecoder().decode(await zip.slice(0, 4).arrayBuffer());
  if (signature !== "PK\u0003\u0004") throw new Error(`Invalid ZIP signature: ${zipPath}`);
  const integrity = Bun.spawnSync(["unzip", "-t", zipPath], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  if (integrity.exitCode !== 0) throw new Error(`Independent unzip validation failed: ${zipPath}`);

  const names = commandText(["unzip", "-Z1", zipPath])
    .split(/\r?\n/)
    .filter((name) => name.length > 0);
  const duplicate = names.find((name, index) => names.indexOf(name) !== index);
  if (duplicate) throw new Error(`Duplicate ZIP entry: ${duplicate}`);
  for (const name of names) {
    const pathError = validateEntryPath(name);
    if (pathError) throw new Error(pathError);
  }

  const sizeMap = zipEntrySizes(commandText(["unzip", "-l", zipPath]));
  const files = names.filter((name) => !name.endsWith("/"));
  const entries = files.map((path) => {
    const size = sizeMap.get(path);
    if (size === undefined) throw new Error(`ZIP listing omitted an entry: ${path}`);
    const content = /\.(?:html|css|m?js|json)$/i.test(path)
      ? commandBytes(["unzip", "-p", zipPath, path])
      : new Uint8Array();
    return { path, size, content: new TextDecoder().decode(content) };
  });
  validatePlaygamaEntries(entries);
  return entries;
}

async function buildZip(game: PlaygamaGame): Promise<string> {
  const directory = gameRoot(game);
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined && !entry[0].startsWith("VITE_"),
    ),
  );
  const outputDir = join(ROOT, "node_modules", ".cache", "playgama", game);
  const siteDir = join(outputDir, "site");
  await mkdir(outputDir, { recursive: true });
  const build = Bun.spawnSync(
    ["bun", "x", "vite", "build", "--mode", "playgama", "--outDir", siteDir, "--emptyOutDir"],
    { cwd: directory, env, stdout: "inherit", stderr: "inherit" },
  );
  if (build.exitCode !== 0) throw new Error(`Vite Playgama build failed for ${game}`);

  const entries = await readBundleEntries(siteDir);
  validatePlaygamaEntries(entries);
  const zipPath = join(outputDir, `${game}.zip`);
  await rm(zipPath, { force: true });
  const topLevel = await readdir(siteDir);
  const result = Bun.spawnSync(["zip", "-qr", "-X", zipPath, ...topLevel], {
    cwd: siteDir,
    stdout: "pipe",
    stderr: "pipe",
  });
  if (result.exitCode !== 0) {
    const detail = new TextDecoder().decode(result.stderr).trim();
    throw new Error(`ZIP creation failed for ${game}${detail ? `: ${detail}` : ""}`);
  }
  await validatePlaygamaZip(zipPath);
  const totalBytes = entries.reduce((total, entry) => total + entry.size, 0);
  console.log(`${game}: ${entries.length} files, ${totalBytes} bytes -> ${zipPath}`);
  return zipPath;
}

function selectedGames(value: string | undefined): readonly PlaygamaGame[] {
  if (value === undefined || value === "all") return PLAYGAMA_GAMES;
  if (!isPlaygamaGame(value)) throw new Error(`Unknown Playgama game: ${value}`);
  return [value];
}

async function main(args: readonly string[]): Promise<void> {
  const [command, target] = args;
  if (command === "build") {
    for (const game of selectedGames(target)) await buildZip(game);
    return;
  }
  if (command === "validate") {
    if (!target) throw new Error("A ZIP path is required");
    const entries = await validatePlaygamaZip(resolve(ROOT, target));
    console.log(`Validated ${entries.length} Playgama ZIP entries.`);
    return;
  }
  throw new Error("Use: games:playgama build [game|all] or games:playgama validate <zip>");
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
