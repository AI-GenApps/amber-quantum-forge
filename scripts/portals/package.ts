import { mkdir, readdir, rm, stat } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { isPortalId, PORTAL_IDS, PORTALS, type PortalId } from "./portals";
import { type BundleEntry, isTextFile, validateEntries } from "./validate";

const ROOT = resolve(import.meta.dir, "../..");
const GAME_DIR = join(ROOT, "apps-games", "crowd-cannon");
/** Everything this tool makes goes here, under `node_modules/.cache`, which git ignores. */
export const OUTPUT_ROOT = join(ROOT, "node_modules", ".cache", "portals");

export const zipName = (portal: PortalId): string => `glimmerhorn-${portal}.zip`;
export const portalDir = (portal: PortalId): string => join(OUTPUT_ROOT, portal);
export const siteDir = (portal: PortalId): string => join(portalDir(portal), "site");
export const zipPath = (portal: PortalId): string => join(portalDir(portal), zipName(portal));

async function listFiles(directory: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`The bundle may not contain symlinks: ${absolute}`);
    if (entry.isDirectory()) found.push(...(await listFiles(absolute)));
    else if (entry.isFile()) found.push(absolute);
  }
  return found;
}

async function readSite(directory: string): Promise<BundleEntry[]> {
  return Promise.all(
    (await listFiles(directory)).map(async (absolute) => {
      const path = relative(directory, absolute).split(sep).join("/");
      const content = isTextFile(path) ? await Bun.file(absolute).text() : "";
      return { path, size: (await stat(absolute)).size, content };
    }),
  );
}

function run(args: string[], cwd: string, env?: Record<string, string>): Uint8Array {
  const result = Bun.spawnSync(args, { cwd, env, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) {
    const detail = new TextDecoder().decode(result.stderr).trim();
    throw new Error(`${args.slice(0, 2).join(" ")} failed${detail ? `: ${detail}` : ""}`);
  }
  return result.stdout;
}

/** Reads a finished ZIP back with the system `unzip`, so the check does not trust the packer's own file list. */
export function readZip(path: string): BundleEntry[] {
  const file = Bun.file(path);
  if (file.size < 4) throw new Error(`Not a ZIP archive: ${path}`);
  run(["unzip", "-tq", path], ROOT);
  const names = new TextDecoder()
    .decode(run(["unzip", "-Z1", path], ROOT))
    .split(/\r?\n/)
    .filter((name) => name.length > 0 && !name.endsWith("/"));
  return names.map((name) => {
    const bytes = run(["unzip", "-p", path, name], ROOT);
    return {
      path: name,
      size: bytes.byteLength,
      content: isTextFile(name) ? new TextDecoder().decode(bytes) : "",
    };
  });
}

const mib = (bytes: number): string => `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;

export interface Packed {
  readonly portal: PortalId;
  readonly zip: string;
  readonly files: number;
  readonly unpackedBytes: number;
  readonly zipBytes: number;
  readonly warnings: string[];
}

/** Builds one portal's site with Vite, validates it, zips it and validates the ZIP read back. */
export async function buildPortal(portal: PortalId): Promise<Packed> {
  // The shell's VITE_* values never reach a portal build: the Vite config does not expose them, and the
  // build does not even see them.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined && !entry[0].startsWith("VITE_"),
    ),
  );
  const site = siteDir(portal);
  await mkdir(portalDir(portal), { recursive: true });
  run(
    ["bunx", "vite", "build", "--mode", `portal-${portal}`, "--outDir", site, "--emptyOutDir"],
    GAME_DIR,
    env,
  );

  const direct = validateEntries(portal, await readSite(site));
  if (direct.errors.length > 0)
    throw new Error(`${PORTALS[portal].name} site:\n${direct.errors.join("\n")}`);

  const zip = zipPath(portal);
  await rm(zip, { force: true });
  // -X: no extra file attributes; -D: no folder entries (itch.io answers 403 for folder URLs).
  run(["zip", "-qrXD", zip, ...(await readdir(site)).sort()], site);

  const entries = readZip(zip);
  const { errors, warnings } = validateEntries(portal, entries);
  if (errors.length > 0) throw new Error(`${PORTALS[portal].name} ZIP:\n${errors.join("\n")}`);
  const unpackedBytes = entries.reduce((sum, entry) => sum + entry.size, 0);
  const packed = {
    portal,
    zip,
    files: entries.length,
    unpackedBytes,
    zipBytes: Bun.file(zip).size,
    warnings,
  };
  const { limits } = PORTALS[portal];
  console.log(
    `${PORTALS[portal].name}: ${zipName(portal)}  ${entries.length} files (limit ${limits.maxFiles ?? "none"}), ` +
      `${mib(unpackedBytes)} unpacked (limit ${mib(limits.maxTotalBytes)}), ${mib(packed.zipBytes)} zipped\n  -> ${zip}`,
  );
  for (const warning of warnings) console.log(`  warning: ${warning}`);
  return packed;
}

const selected = (value: string | undefined): readonly PortalId[] => {
  if (value === undefined || value === "all") return PORTAL_IDS;
  if (!isPortalId(value))
    throw new Error(`Unknown portal "${value}". Use one of: ${PORTAL_IDS.join(", ")}, all`);
  return [value];
};

async function main(args: readonly string[]): Promise<void> {
  const [command, target, second] = args;
  if (command === "build") {
    for (const portal of selected(target)) await buildPortal(portal);
    return;
  }
  if (command === "validate") {
    if (!target) throw new Error("Give the ZIP to validate");
    const path = resolve(target);
    const guessed = /glimmerhorn-([a-z]+)\.zip$/.exec(path)?.[1] ?? second;
    if (!isPortalId(guessed)) throw new Error("Name the portal: validate <zip> <portal>");
    const entries = readZip(path);
    const { errors, warnings } = validateEntries(guessed, entries);
    for (const warning of warnings) console.log(`warning: ${warning}`);
    if (errors.length > 0) throw new Error(errors.join("\n"));
    console.log(`${PORTALS[guessed].name}: ${entries.length} files, all checks passed.`);
    return;
  }
  throw new Error("Use: package.ts build [portal|all]  |  package.ts validate <zip> [portal]");
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
