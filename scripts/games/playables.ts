import { mkdir, readdir, rm, stat } from "node:fs/promises";
import { join, posix, relative, resolve, sep } from "node:path";

const ROOT = resolve(import.meta.dir, "../..");
const SDK_URL = "https://www.youtube.com/game_api/v1";
const MAX_FILE_SIZE = 30 * 1024 * 1024;
const MAX_BUNDLE_SIZE = 250 * 1024 * 1024;
const MAX_FILE_COUNT = 8000;
const VALID_SEGMENT = /^[A-Za-z0-9._-]+$/;

export const PLAYABLE_GAMES = ["lantern-loops", "lost-parcel-desk", "drop-fuse"] as const;
export type PlayableGame = (typeof PLAYABLE_GAMES)[number];

export interface BundleEntry {
  readonly path: string;
  readonly size: number;
  readonly content: string;
}

const isPlayableGame = (value: string | undefined): value is PlayableGame =>
  PLAYABLE_GAMES.some((game) => game === value);

const gameRoot = (game: PlayableGame): string => join(ROOT, "apps-games", game);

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

function localReference(from: string, reference: string): string | null {
  const value = reference.trim();
  if (!value || value.startsWith("#") || /^(data|blob|mailto|tel):/i.test(value)) return null;
  if (/^https?:\/\//i.test(value)) {
    if (value === SDK_URL) return null;
    throw new Error(`External bundle reference is not allowed: ${value}`);
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(value)) throw new Error(`Unsupported bundle reference: ${value}`);
  if (value.startsWith("/") || value.startsWith("\\"))
    throw new Error(`Bundle paths must be relative: ${from} -> ${value}`);
  const pathname = decodeURIComponent(value.split(/[?#]/, 1)[0] ?? "");
  const sourceDirectory = posix.dirname(from);
  const target = pathname.endsWith("/")
    ? posix.normalize(posix.join(sourceDirectory, pathname, "index.html"))
    : posix.normalize(posix.join(sourceDirectory, pathname || "index.html"));
  if (target === ".." || target.startsWith("../"))
    throw new Error(`Bundle path escapes its root: ${from} -> ${value}`);
  return target;
}

function references(path: string, content: string): string[] {
  const matches: string[] = [];
  const patterns = path.endsWith(".html")
    ? [/(?:src|href|poster)\s*=\s*["']([^"']+)["']/gi]
    : path.endsWith(".css")
      ? [/url\(\s*["']?([^"')]+)["']?\s*\)/gi, /@import\s+["']([^"']+)["']/gi]
      : /\.(?:m?js)$/.test(path)
        ? [/(?:\bfrom\s*|\bimport\s*\(\s*|new URL\(\s*|\bfetch\(\s*|\bAudio\(\s*)["']([^"']+)["']/g]
        : [];
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) {
      if (match[1]) matches.push(match[1]);
    }
  }
  if (/\.(?:m?js|css|html)$/i.test(path)) {
    for (const match of content.matchAll(
      /(["'`])\/(?!\/)([^"'`\s]+\.(?:html|m?js|css|json|wasm|woff2?|ttf|otf|png|jpe?g|svg|webp|gif|mp3|wav|ogg))(?:[?#][^"'`]*)?\1/gi,
    )) {
      matches.push(`/${match[2]}`);
    }
  }
  return matches;
}

const validateEntryPath = (path: string): string | null => {
  const trimmed = path.endsWith("/") ? path.slice(0, -1) : path;
  const segments = trimmed.split("/");
  if (
    !trimmed ||
    path.startsWith("/") ||
    path.includes("\\") ||
    segments.some((segment) => segment === "." || segment === ".." || !VALID_SEGMENT.test(segment))
  ) {
    return `Unsupported bundle path: ${path}`;
  }
  return null;
};

export function validateBundleEntries(entries: readonly BundleEntry[]): void {
  const errors: string[] = [];
  const paths = new Set(entries.map((entry) => entry.path));
  if (!paths.has("index.html")) errors.push("ZIP must contain index.html at its root");
  if (entries.length > MAX_FILE_COUNT) errors.push(`Bundle has more than ${MAX_FILE_COUNT} files`);
  const totalSize = entries.reduce((total, entry) => total + entry.size, 0);
  if (totalSize >= MAX_BUNDLE_SIZE) errors.push("Bundle must be smaller than 250 MiB");

  for (const entry of entries) {
    const pathError = validateEntryPath(entry.path);
    if (pathError) errors.push(pathError);
    if (entry.size >= MAX_FILE_SIZE) errors.push(`File must be smaller than 30 MiB: ${entry.path}`);
    for (const reference of references(entry.path, entry.content)) {
      try {
        const target = localReference(entry.path, reference);
        if (target !== null && !paths.has(target))
          errors.push(`Missing bundle reference: ${entry.path} -> ${reference}`);
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
      }
    }
  }

  const index = entries.find((entry) => entry.path === "index.html");
  if (index) {
    const sdkIndex = index.content.indexOf(`<script src="${SDK_URL}"></script>`);
    const moduleIndex = index.content.search(/<script\b[^>]*type=["']module["']/i);
    if (sdkIndex < 0) errors.push("index.html must load the YouTube SDK");
    if (moduleIndex < 0 || sdkIndex > moduleIndex)
      errors.push("YouTube SDK must load before the game module");
  }

  if (errors.length > 0) throw new Error(errors.join("\n"));
}

async function readBundleEntries(root: string): Promise<BundleEntry[]> {
  const paths = await listFiles(root);
  const entries = await Promise.all(
    paths.map(async (absolute) => {
      const path = relative(root, absolute).split(sep).join("/");
      const file = Bun.file(absolute);
      const content = /\.(?:html|css|m?js)$/i.test(path) ? await file.text() : "";
      return { path, size: (await stat(absolute)).size, content };
    }),
  );
  return entries;
}

export async function validateZip(zipPath: string): Promise<BundleEntry[]> {
  const zip = Bun.file(zipPath);
  if (zip.size < 4) throw new Error(`Not a ZIP archive: ${zipPath}`);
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
    const content = /\.(?:html|css|m?js)$/i.test(path)
      ? commandBytes(["unzip", "-p", zipPath, path])
      : new Uint8Array();
    return { path, size, content: new TextDecoder().decode(content) };
  });
  validateBundleEntries(entries);
  return entries;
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

async function buildZip(game: PlayableGame): Promise<string> {
  const directory = gameRoot(game);
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined && !entry[0].startsWith("VITE_"),
    ),
  );
  const outputDir = join(ROOT, "node_modules", ".cache", "youtube-playables", game);
  const siteDir = join(outputDir, "site");
  await mkdir(outputDir, { recursive: true });
  const build = Bun.spawnSync(
    ["bun", "x", "vite", "build", "--mode", "youtube", "--outDir", siteDir, "--emptyOutDir"],
    {
      cwd: directory,
      env,
      stdout: "inherit",
      stderr: "inherit",
    },
  );
  if (build.exitCode !== 0) throw new Error(`Vite YouTube build failed for ${game}`);

  const entries = await readBundleEntries(siteDir);
  validateBundleEntries(entries);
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
  await validateZip(zipPath);
  console.log(
    `${game}: ${entries.length} files, ${entries.reduce((total, entry) => total + entry.size, 0)} bytes -> ${zipPath}`,
  );
  return zipPath;
}

function selectedGames(value: string | undefined): readonly PlayableGame[] {
  if (value === undefined || value === "all") return PLAYABLE_GAMES;
  if (!isPlayableGame(value)) throw new Error(`Unknown game: ${value}`);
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
    const entries = await validateZip(resolve(ROOT, target));
    console.log(`Validated ${entries.length} ZIP entries.`);
    return;
  }
  throw new Error("Use: games:playables build [game|all] or games:playables validate <zip>");
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
