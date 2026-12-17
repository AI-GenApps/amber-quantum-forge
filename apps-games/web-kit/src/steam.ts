export interface SteamStatus {
  readonly appId: number;
  readonly mode: "steamworks" | "offline-fallback";
  readonly steamAvailable: boolean;
  readonly playerName: string | null;
  readonly fallbackReason: string | null;
}

export interface SteamDesktopBridge {
  readonly isDesktop: true;
  readonly getStatus: () => Promise<SteamStatus>;
  readonly unlockAchievement: (id: string) => Promise<boolean>;
  readonly cloudRead: (name: string) => Promise<string | null>;
  readonly cloudWrite: (name: string, content: string) => Promise<boolean>;
  readonly cloudDelete: (name: string) => Promise<boolean>;
  readonly activateOverlay: (dialog?: string) => Promise<boolean>;
  readonly toggleFullscreen: () => Promise<boolean>;
  readonly isFullscreen: () => Promise<boolean>;
  readonly quit: () => Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function getSteamDesktop(
  globalScope: unknown = typeof window !== "undefined" ? window : undefined,
): SteamDesktopBridge | null {
  if (!isRecord(globalScope)) return null;
  const candidate = globalScope.steamDesktop;
  if (!isRecord(candidate) || candidate.isDesktop !== true) return null;
  if (typeof candidate.getStatus !== "function" || typeof candidate.quit !== "function") {
    return null;
  }
  return candidate as unknown as SteamDesktopBridge;
}

export function isSteamDesktop(
  globalScope: unknown = typeof window !== "undefined" ? window : undefined,
): boolean {
  return getSteamDesktop(globalScope) !== null;
}

export async function unlockSteamAchievement(id: string, globalScope?: unknown): Promise<boolean> {
  const bridge = getSteamDesktop(globalScope);
  if (!bridge) return false;
  return bridge.unlockAchievement(id);
}

export async function readSteamCloudFile(
  name: string,
  globalScope?: unknown,
): Promise<string | null> {
  const bridge = getSteamDesktop(globalScope);
  if (!bridge) return null;
  return bridge.cloudRead(name);
}

export async function writeSteamCloudFile(
  name: string,
  content: string,
  globalScope?: unknown,
): Promise<boolean> {
  const bridge = getSteamDesktop(globalScope);
  if (!bridge) return false;
  return bridge.cloudWrite(name, content);
}

export async function toggleDesktopFullscreen(globalScope?: unknown): Promise<boolean> {
  const bridge = getSteamDesktop(globalScope);
  if (!bridge) return false;
  return bridge.toggleFullscreen();
}

export async function quitDesktopApp(globalScope?: unknown): Promise<boolean> {
  const bridge = getSteamDesktop(globalScope);
  if (!bridge) return false;
  await bridge.quit();
  return true;
}
