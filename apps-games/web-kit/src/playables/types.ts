import type { Lifecycle } from "../lifecycle";
import type { StorageAdapter } from "../save";

export interface PlayablesGameApi {
  firstFrameReady(): void;
  gameReady(): void;
  loadData(): Promise<string>;
  saveData(data: string): Promise<void>;
}

export interface PlayablesSystemApi {
  isAudioEnabled(): boolean;
  onAudioEnabledChange(callback: (enabled: boolean) => void): () => void;
  onPause(callback: () => void): () => void;
  onResume(callback: () => void): () => void;
}

export interface PlayablesApi {
  readonly IN_PLAYABLES_ENV: boolean;
  readonly game: PlayablesGameApi;
  readonly system: PlayablesSystemApi;
}

export interface PlayablesStorageAdapter extends StorageAdapter {
  ready(): Promise<void>;
  flush(): Promise<void>;
}

export interface PlayablesAudioTarget {
  setSystemAudioEnabled(enabled: boolean): void;
}

export interface PlayablesLifecycle extends Omit<Lifecycle, "onPause"> {
  readonly paused: boolean;
  subscribePaused(listener: (paused: boolean) => void): () => void;
  onPause(listener: () => void | Promise<void>): () => void;
}

export interface PlayablesRuntime {
  readonly adapter: PlayablesStorageAdapter;
  readonly lifecycle: PlayablesLifecycle;
  readonly paused: boolean;
  subscribePaused(listener: (paused: boolean) => void): () => void;
  bindAudio(targets: readonly PlayablesAudioTarget[]): () => void;
  firstFrameReady(): void;
  gameReady(): void;
  dispose(): void;
}

export interface PlayablesRuntimeOptions {
  readonly gameId: string;
  readonly api?: PlayablesApi;
  readonly onError?: (context: string, error: unknown) => void;
}
