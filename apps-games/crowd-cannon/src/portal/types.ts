import type { Lifecycle, StorageAdapter } from "@web-games/kit";

export type PortalId = "playgama" | "crazygames" | "itch" | "youtube";

/** Where a battle is, as far as a portal cares. `left` means the battle screen closed. */
export type BattlePhase = "playing" | "paused" | "won" | "lost" | "left";

export interface BattleInfo {
  /** The campaign level, or null for the daily and practice runs. */
  readonly level: number | null;
  /** Changes whenever a new run starts (a retry or the next level), so a restart is not read as a resume. */
  readonly run: unknown;
}

/** What the game needs from the audio manager to follow the portal's mute switch. */
export interface MutableAudio {
  syncSettings(enabled: { sound: boolean; music: boolean }): void;
}

/**
 * A web portal's SDK as the game sees it. One adapter per portal is compiled in, chosen when the build
 * is made (`import.meta.env.PORTAL`), so a portal's ZIP never carries another portal's code. Every method
 * is safe to call when the SDK is missing or fails: the game must still start and play.
 */
export interface Portal {
  readonly id: PortalId;
  /** Replaces the page lifecycle: pause and resume come from the portal, not from the page. */
  readonly lifecycle: Lifecycle;
  /** The portal's own save store, or null to use the device storage (`localStorage`, or memory if blocked). */
  readonly storage: StorageAdapter | null;
  /** Starts the SDK and loads the saved progress. Resolves in every case, never rejects. */
  init(): Promise<void>;
  /** The loading screen is up. */
  loading(): void;
  /** The first screen can take input (home or the first-run intro). */
  ready(): void;
  /** The battle changed phase. */
  battle(phase: BattlePhase, info: BattleInfo): void;
  /** Keeps the audio off while the portal says so. Returns the function that detaches it. */
  attachAudio(audio: MutableAudio): () => void;
  dispose(): void;
}
