import type { BackOptions, Lifecycle } from "../lifecycle";
import type { StorageAdapter } from "../save";

export type PlaygamaDeviceType = "desktop" | "mobile" | "tablet" | "tv";

export interface PlaygamaEventNames {
  readonly AUDIO_STATE_CHANGED?: string;
  readonly PAUSE_STATE_CHANGED?: string;
  readonly INTERSTITIAL_STATE_CHANGED?: string;
  readonly REWARDED_STATE_CHANGED?: string;
  readonly VISIBILITY_STATE_CHANGED?: string;
}

export interface PlaygamaPlatformApi {
  readonly id?: string;
  readonly language?: string;
  readonly isAudioEnabled?: boolean;
  readonly isExternalLinksAllowed?: boolean;
  sendMessage(message: string): Promise<void> | void;
  on?(event: string, listener: (value: unknown) => void): void;
  off?(event: string, listener: (value: unknown) => void): void;
}

export interface PlaygamaGameApi {
  readonly visibilityState?: string;
  on?(event: string, listener: (state: string) => void): void;
  off?(event: string, listener: (state: string) => void): void;
}

export interface PlaygamaDeviceApi {
  readonly type?: string;
}

export interface PlaygamaStorageApi {
  readonly defaultType?: string;
  get(key: string | readonly string[], type?: string): Promise<unknown>;
  set(key: string | readonly string[], value: unknown, type?: string): Promise<void>;
  delete?(key: string | readonly string[], type?: string): Promise<void>;
}

export interface PlaygamaAdvertisementApi {
  readonly interstitialState?: string;
  readonly rewardedState?: string;
  readonly minimumDelayBetweenInterstitial?: number;
  setMinimumDelayBetweenInterstitial?(seconds: number): void;
  showInterstitial?(placement?: string): void;
  showRewarded?(placement?: string): void;
  on?(event: string, listener: (state: string) => void): void;
  off?(event: string, listener: (state: string) => void): void;
}

export interface PlaygamaBridgeApi {
  readonly EVENT_NAME?: PlaygamaEventNames;
  initialize(): Promise<void>;
  readonly platform: PlaygamaPlatformApi;
  readonly storage: PlaygamaStorageApi;
  readonly device?: PlaygamaDeviceApi;
  readonly game?: PlaygamaGameApi;
  readonly advertisement?: PlaygamaAdvertisementApi;
}

export interface PlaygamaAudioTarget {
  setSystemAudioEnabled(enabled: boolean): void;
}

export interface PlaygamaStorageAdapter extends StorageAdapter {
  hydrate(): Promise<void>;
  flush(): Promise<void>;
}

export interface PlaygamaLifecycle extends Pick<Lifecycle, "onPause" | "onResume" | "onBack"> {
  readonly paused: boolean;
  onPauseStateChange(handler: (paused: boolean) => void): () => void;
  onBack(handler: () => boolean, options?: BackOptions): () => void;
  dispose(): void;
}

export interface PlaygamaRuntimeOptions {
  readonly bridge?: PlaygamaBridgeApi;
  readonly storageKey?: string;
  readonly adStartTimeoutMs?: number;
  /** Longest a single interstitial may keep showInterstitial pending; defaults to 75 seconds. */
  readonly adMaxDurationMs?: number;
  readonly onError?: (context: string, error: unknown) => void;
}

export interface PlaygamaRuntime {
  readonly active: true;
  readonly platformId: string;
  readonly language: string;
  readonly deviceType: PlaygamaDeviceType;
  readonly isDesktop: boolean;
  readonly isExternalLinksAllowed: boolean;
  readonly storage: PlaygamaStorageAdapter;
  readonly lifecycle: PlaygamaLifecycle;
  initialize(): Promise<void>;
  markGameReady(): Promise<void>;
  attachAudio(target: PlaygamaAudioTarget): () => void;
  showInterstitial(placement?: string): Promise<void>;
  dispose(): void;
}
