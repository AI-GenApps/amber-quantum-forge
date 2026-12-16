import { access, mkdir, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  findSteamTarget,
  SPACEWAR_APP_ID,
  STEAM_GAME_TARGETS,
  type SteamGameTarget,
  type SteamPlatform,
} from "./steam-catalog";
import { writeSteamPipeFiles } from "./steam-vdf";
import { writeSteamWrapperFiles } from "./steam-wrapper";

export interface ParsedSteamArgs {
  readonly command: "list" | "stage" | "vdf" | "package" | "preview";
  readonly slug: string | null;
  readonly appId: number | null;
  readonly version: string;
  readonly branch: string;
  readonly description: string | null;
  readonly previewVdf: boolean;
  readonly platforms: readonly SteamPlatform[];
}

const VALID_PLATFORMS: readonly SteamPlatform[] = ["win", "mac", "linux"];

function isSteamPlatform(value: string): value is SteamPlatform {
  return VALID_PLATFORMS.includes(value as SteamPlatform);
}

export function parseSteamArgs(argv: readonly string[]): ParsedSteamArgs {
  const [rawCommand, ...rest] = argv;
  const commands = ["list", "stage", "vdf", "package", "preview"] as const;
  if (!rawCommand || !commands.includes(rawCommand as ParsedSteamArgs["command"])) {
    throw new Error(
      "Usage: bun run games:steam <list|stage|vdf|package|preview> [slug] [--app-id <id> (required for package and vdf)] [--platform win|mac|linux] [--branch <name>] [--desc <text>] [--version <semver>] [--dry-run]",
    );
  }

  let slug: string | null = null;
  let appId: number | null = null;
  let version = "0.1.0";
  let branch = "";
  let description: string | null = null;
  let previewVdf = false;
  const platforms: SteamPlatform[] = [];

  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    if (!token) continue;
    if (token === "--app-id") {
      const next = rest[++i];
      const parsed = Number(next);
      if (!next || !Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid --app-id value: ${next ?? ""}`);
      }
      appId = parsed;
    } else if (token === "--version") {
      const next = rest[++i];
      if (!next || !/^\d+\.\d+\.\d+/.test(next)) {
        throw new Error(`Invalid --version value: ${next ?? ""}`);
      }
      version = next;
    } else if (token === "--branch") {
      const next = rest[++i];
      if (next === undefined) throw new Error("Missing value for --branch");
      branch = next;
    } else if (token === "--desc") {
      const next = rest[++i];
      if (!next) throw new Error("Missing value for --desc");
      description = next;
    } else if (token === "--platform") {
      const next = rest[++i];
      if (!next || !isSteamPlatform(next)) {
        throw new Error(`Invalid --platform "${next ?? ""}". Use win, mac, or linux.`);
      }
      if (!platforms.includes(next)) platforms.push(next);
    } else if (token === "--dry-run") {
      previewVdf = true;
    } else if (!token.startsWith("--") && slug === null) {
      slug = token;
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }

  const command = rawCommand as ParsedSteamArgs["command"];
  if (command === "package" || command === "vdf") {
    if (appId === null) {
      throw new Error(
        `"${command}" requires an explicit --app-id <your Steam App ID>. The Spacewar test ID (${SPACEWAR_APP_ID}) is only a default for stage and preview.`,
      );
    }
    if (appId === SPACEWAR_APP_ID) {
      throw new Error(
        `"${command}" refuses the Spacewar test App ID (${SPACEWAR_APP_ID}); pass the real Steam App ID.`,
      );
    }
  }

  return {
    command,
    slug,
    appId,
    version,
    branch,
    description,
    previewVdf,
    platforms: platforms.length > 0 ? platforms : VALID_PLATFORMS,
  };
}

export async function validateWebBundle(webDir: string): Promise<{
  readonly entryScript: string;
  readonly fileCount: number;
}> {
  const entries = await readdir(webDir, { recursive: true, withFileTypes: true });
  let fileCount = 0;

  for (const entry of entries) {
    if (entry.isDirectory()) continue;
    const filePath = join(entry.parentPath, entry.name);
    if (
      !entry.isFile() ||
      /^(?:\.env|\.dev\.vars|_worker\.js)|\.(?:pem|key|map)$/i.test(entry.name)
    ) {
      throw new Error(`Refusing unexpected file in Steam bundle: ${filePath}`);
    }
    if ((await stat(filePath)).size > 100 * 1024 * 1024) {
      throw new Error(`Asset exceeds 100MB single-file limit: ${filePath}`);
    }
    fileCount++;
  }

  const indexFile = Bun.file(join(webDir, "index.html"));
  if (!(await indexFile.exists())) {
    throw new Error(`Missing index.html in Steam web bundle: ${webDir}`);
  }
  const html = await indexFile.text();
  const entryScript = html.match(/<script[^>]+src="(\.?\/assets\/[\w.-]+\.js)"/)?.[1];
  if (!entryScript || html.includes("youtube.com/game_api")) {
    throw new Error(`Missing standard Vite entry point in ${webDir}`);
  }
  const normalizedScript = entryScript.replace(/^\.?\//, "");
  if (!(await Bun.file(join(webDir, normalizedScript)).exists())) {
    throw new Error(`Referenced Vite script does not exist: ${entryScript}`);
  }

  return { entryScript, fileCount };
}

async function runCommand(cmd: string[], cwd: string): Promise<void> {
  const proc = Bun.spawn(cmd, { cwd, stdout: "inherit", stderr: "inherit" });
  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    throw new Error(`Command failed (${exitCode}): ${cmd.join(" ")}`);
  }
}

function resolveAppId(target: SteamGameTarget, explicit: number | null): number {
  return explicit ?? target.defaultSteamAppId;
}

export const OFFLINE_ONLY_NOTICE =
  "WARNING: v1 Steam builds are offline-only. Sign-in, online leaderboards, and cloud saves are unavailable in the desktop wrapper until a Steam-ticket auth path exists (Firebase popup sign-in cannot work from app://game, and no API base URL is passed to the staged build).";

async function stageGame(target: SteamGameTarget, args: ParsedSteamArgs): Promise<void> {
  const appId = resolveAppId(target, args.appId);
  const webDir = join(target.stageDir, "app", "web");
  await mkdir(webDir, { recursive: true });
  await runCommand(["bun", "run", "build", "--outDir", webDir, "--emptyOutDir"], target.appDir);
  const { fileCount } = await validateWebBundle(webDir);
  const wrapper = await writeSteamWrapperFiles({
    target,
    steamAppId: appId,
    version: args.version,
  });
  const vdf = await writeSteamPipeFiles(target, {
    appId,
    description: args.description ?? `${target.title} v${args.version}`,
    setLiveBranch: args.branch,
    preview: args.previewVdf,
    platforms: args.platforms,
  });
  console.log(`Staged ${target.title} (${target.slug}): ${fileCount} web files`);
  console.log(`  App wrapper: ${wrapper.appDir}`);
  console.log(`  SteamPipe VDF: ${vdf.appVdfPath}`);
  console.warn(OFFLINE_ONLY_NOTICE);
}

/**
 * Fails when the Steamworks native module is missing for a real (non-Spacewar) App ID,
 * so a build never ships that silently falls back to the offline stub.
 */
export async function assertSteamworksInstalled(appDir: string, appId: number): Promise<void> {
  if (appId === SPACEWAR_APP_ID) return;
  try {
    await access(join(appDir, "node_modules", "steamworks.js", "package.json"));
  } catch {
    throw new Error(
      `steamworks.js is not installed in ${appDir}; refusing to package App ID ${appId} without Steam integration. Re-run after a successful \`bun install\` there.`,
    );
  }
}

async function installWrapperDependencies(appDir: string): Promise<void> {
  await runCommand(["bun", "install"], appDir);
}

async function packageGame(target: SteamGameTarget, args: ParsedSteamArgs): Promise<void> {
  await stageGame(target, args);
  const appDir = join(target.stageDir, "app");
  await installWrapperDependencies(appDir);
  await assertSteamworksInstalled(appDir, resolveAppId(target, args.appId));
  const platformFlags = args.platforms.map((platform) => `--${platform}`);
  await runCommand(
    ["bunx", "electron-builder", "--config", "electron-builder.json", ...platformFlags],
    appDir,
  );
}

async function previewGame(target: SteamGameTarget, args: ParsedSteamArgs): Promise<void> {
  await stageGame(target, args);
  const appDir = join(target.stageDir, "app");
  await installWrapperDependencies(appDir);
  await runCommand(["bunx", "electron", "."], appDir);
}

function printCatalog(): void {
  for (const target of STEAM_GAME_TARGETS) {
    console.log(
      `${target.tier.toUpperCase()}  ${target.slug.padEnd(22)} ${target.title.padEnd(22)} ${target.appId}`,
    );
  }
}

if (import.meta.main) {
  const args = parseSteamArgs(Bun.argv.slice(2));
  if (args.command === "list") {
    printCatalog();
  } else {
    if (!args.slug) {
      throw new Error(`Command "${args.command}" requires a game slug.`);
    }
    const target = findSteamTarget(args.slug);
    if (args.command === "vdf") {
      const appId = resolveAppId(target, args.appId);
      const result = await writeSteamPipeFiles(target, {
        appId,
        description: args.description ?? `${target.title} v${args.version}`,
        setLiveBranch: args.branch,
        preview: args.previewVdf,
        platforms: args.platforms,
      });
      console.log(`Generated SteamPipe VDF files in ${result.scriptsDir}`);
    } else if (args.command === "stage") {
      await stageGame(target, args);
    } else if (args.command === "package") {
      await packageGame(target, args);
    } else if (args.command === "preview") {
      await previewGame(target, args);
    }
  }
}
