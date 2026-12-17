import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { resolveDepotIds, type SteamGameTarget, type SteamPlatform } from "./steam-catalog";

export interface SteamVdfOptions {
  readonly appId: number;
  readonly description: string;
  readonly setLiveBranch: string;
  readonly preview: boolean;
  readonly platforms: readonly SteamPlatform[];
}

function escapeVdf(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`VDF string cannot contain newlines: ${value}`);
  }
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

function assertPositiveInt(value: number, label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer, received ${String(value)}`);
  }
}

export function buildDepotVdf(depotId: number, platform: SteamPlatform): string {
  assertPositiveInt(depotId, "Depot ID");
  const lines = [
    '"DepotBuildConfig"',
    "{",
    `  "DepotID" "${depotId}"`,
    `  "ContentRoot" "../dist/${platform}"`,
    '  "FileMapping"',
    "  {",
    '    "LocalPath" "*"',
    '    "DepotPath" "."',
    '    "recursive" "1"',
    "  }",
    '  "FileExclusion" "*.pdb"',
    '  "FileExclusion" "*.map"',
    '  "FileExclusion" ".DS_Store"',
    "}",
    "",
  ];
  return lines.join("\n");
}

export function buildAppVdf(options: SteamVdfOptions): string {
  assertPositiveInt(options.appId, "App ID");
  const depotIds = resolveDepotIds(options.appId);
  const depotLines = options.platforms.map((platform) => {
    const depotId = depotIds[platform];
    return `    "${depotId}" "depot_build_${depotId}.vdf"`;
  });

  const lines = [
    '"appbuild"',
    "{",
    `  "appid" "${options.appId}"`,
    `  "desc" "${escapeVdf(options.description)}"`,
    '  "buildoutput" "../output"',
    '  "contentroot" "../dist"',
    `  "setlive" "${escapeVdf(options.setLiveBranch)}"`,
    `  "preview" "${options.preview ? "1" : "0"}"`,
    '  "depots"',
    "  {",
    ...depotLines,
    "  }",
    "}",
    "",
  ];
  return lines.join("\n");
}

export async function writeSteamPipeFiles(
  target: SteamGameTarget,
  options: SteamVdfOptions,
): Promise<{
  readonly scriptsDir: string;
  readonly appVdfPath: string;
  readonly depotVdfPaths: readonly string[];
  readonly appIdFilePath: string;
}> {
  const scriptsDir = join(target.stageDir, "steampipe");
  await mkdir(scriptsDir, { recursive: true });

  const depotIds = resolveDepotIds(options.appId);
  const depotVdfPaths: string[] = [];

  for (const platform of options.platforms) {
    const depotId = depotIds[platform];
    const depotPath = join(scriptsDir, `depot_build_${depotId}.vdf`);
    await Bun.write(depotPath, buildDepotVdf(depotId, platform));
    depotVdfPaths.push(depotPath);
  }

  const appVdfPath = join(scriptsDir, `app_build_${options.appId}.vdf`);
  await Bun.write(appVdfPath, buildAppVdf(options));

  const appIdFilePath = join(target.stageDir, "app", "steam_appid.txt");
  await mkdir(join(target.stageDir, "app"), { recursive: true });
  await Bun.write(appIdFilePath, `${options.appId}\n`);

  return { scriptsDir, appVdfPath, depotVdfPaths, appIdFilePath };
}
