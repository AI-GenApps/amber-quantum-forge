import { join, resolve } from "node:path";
import { GAME_REGISTRY } from "./registry-games";

type SteamTier = "tier1" | "tier2";
export type SteamPlatform = "win" | "mac" | "linux";

export interface SteamGameTarget {
  readonly slug: string;
  readonly registryId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly appId: string;
  readonly executableName: string;
  readonly tier: SteamTier;
  readonly appDir: string;
  readonly stageDir: string;
  readonly defaultWindow: {
    readonly width: number;
    readonly height: number;
    readonly minWidth: number;
    readonly minHeight: number;
  };
  readonly defaultSteamAppId: number;
}

const STEAM_WEB_SPECS = [
  { slug: "city-drive", tier: "tier1", width: 1280, height: 720 },
  { slug: "the-last-window", tier: "tier1", width: 1280, height: 720 },
  { slug: "lost-parcel-desk", tier: "tier1", width: 1280, height: 720 },
  { slug: "cloud-observatory", tier: "tier1", width: 1280, height: 720 },
  { slug: "floodplain-dispatch", tier: "tier1", width: 1280, height: 720 },
  { slug: "lantern-loops", tier: "tier1", width: 1280, height: 720 },
  { slug: "dress-rehearsal", tier: "tier1", width: 1280, height: 720 },
  { slug: "chess", tier: "tier2", width: 1280, height: 800 },
  { slug: "solitaire", tier: "tier2", width: 1280, height: 800 },
  { slug: "tide-tiles", tier: "tier2", width: 1280, height: 800 },
  { slug: "hex-hive", tier: "tier2", width: 1280, height: 800 },
  { slug: "drop-fuse", tier: "tier2", width: 1280, height: 800 },
  { slug: "merge-trails", tier: "tier2", width: 1280, height: 800 },
  { slug: "element-forge", tier: "tier2", width: 1280, height: 800 },
] as const;

export const SPACEWAR_APP_ID = 480;

const REPO_ROOT = resolve(import.meta.dir, "../..");

export const STEAM_GAME_TARGETS: readonly SteamGameTarget[] = STEAM_WEB_SPECS.map((spec) => {
  const relPath = `apps-games/${spec.slug}`;
  const entry = GAME_REGISTRY.find((game) => game.engine === "web" && game.paths.app === relPath);
  if (!entry) {
    throw new Error(`Missing registered web game for Steam target: ${spec.slug}`);
  }
  const executableName = spec.slug.replaceAll(/[^a-z0-9-]/gi, "");
  return {
    slug: spec.slug,
    registryId: entry.id,
    title: entry.publicTitle,
    subtitle: entry.subtitle,
    appId: entry.identity.androidApplicationId,
    executableName,
    tier: spec.tier,
    appDir: join(REPO_ROOT, relPath),
    stageDir: join(REPO_ROOT, "build/steam", spec.slug),
    defaultWindow: {
      width: spec.width,
      height: spec.height,
      minWidth: 960,
      minHeight: 600,
    },
    defaultSteamAppId: SPACEWAR_APP_ID,
  };
});

export function findSteamTarget(slug: string): SteamGameTarget {
  const target = STEAM_GAME_TARGETS.find((item) => item.slug === slug || item.registryId === slug);
  if (!target) {
    const valid = STEAM_GAME_TARGETS.map((item) => item.slug).join(", ");
    throw new Error(`Unknown Steam game slug "${slug}". Valid slugs: ${valid}`);
  }
  return target;
}

export function resolveDepotIds(appId: number): Record<SteamPlatform, number> {
  if (!Number.isInteger(appId) || appId <= 0) {
    throw new Error(`Invalid Steam App ID: ${String(appId)}`);
  }
  return {
    win: appId + 1,
    mac: appId + 2,
    linux: appId + 3,
  };
}
