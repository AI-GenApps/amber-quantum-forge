import type { AudioManager } from "@web-games/kit";

export interface SoundSettings {
  readonly sound: boolean;
  readonly music: boolean;
  readonly muted: boolean;
}

/**
 * What the audio manager is told. The master mute wins over both switches, but it never edits
 * them, so turning the mute off restores exactly what the player had chosen in Settings.
 */
export const effectiveSound = (s: SoundSettings): { sound: boolean; music: boolean } => ({
  sound: s.sound && !s.muted,
  music: s.music && !s.muted,
});

const UNLOCK_EVENTS = ["pointerdown", "touchend", "keydown", "click"] as const;

/** The wrapped manager, plus whether the master mute is on. */
export type MutableAudio = AudioManager & { readonly muted: boolean };

/**
 * Keeps the audio context untouched while the master mute is on: nothing is created, unlocked or
 * resumed (so no sound can start on the first tap), and the wanted music is remembered and started
 * once the player unmutes. Every other call goes straight to the wrapped manager.
 */
export const withMuteGate = (inner: AudioManager, isMuted: () => boolean): MutableAudio => {
  let wanted: { id: string; fadeMs?: number } | null = null;
  let wasMuted = isMuted();
  const gate: MutableAudio = {
    /**
     * While muted this is false because asking `inner` would create the audio context, which the
     * mute must not do. It does NOT mean the device cannot play sound: read `muted` for that, and
     * show "sound unsupported" only when `muted` is false and this is false. No screen reads it today.
     */
    get available() {
      return isMuted() ? false : inner.available;
    },
    get muted() {
      return isMuted();
    },
    get unlocked() {
      return inner.unlocked;
    },
    get currentMusic() {
      return inner.currentMusic;
    },
    unlock: async () => (isMuted() ? false : inner.unlock()),
    installUnlock(target = globalThis.document, events = UNLOCK_EVENTS) {
      if (!target) return () => undefined;
      const remove = (): void => {
        for (const name of events) target.removeEventListener(name, handler);
      };
      const handler = (): void => {
        void gate.unlock().then((ok) => {
          if (ok) remove();
        });
      };
      for (const name of events) target.addEventListener(name, handler);
      return remove;
    },
    addBuffer: (id, buffer) => inner.addBuffer(id, buffer),
    load: async (id, url) => (isMuted() ? false : inner.load(id, url)),
    has: (id) => inner.has(id),
    play: (id, options) => (isMuted() ? false : inner.play(id, options)),
    playMusic(id, options = {}) {
      wanted = { id, ...(options.fadeMs === undefined ? {} : { fadeMs: options.fadeMs }) };
      if (!isMuted()) inner.playMusic(id, options);
    },
    stopMusic(options) {
      wanted = null;
      inner.stopMusic(options);
    },
    setVolume: (kind, value) => inner.setVolume(kind, value),
    getVolume: (kind) => inner.getVolume(kind),
    syncSettings(enabled) {
      inner.syncSettings(enabled);
      const muted = isMuted();
      if (!muted && wasMuted) {
        if (wanted && enabled.music) inner.playMusic(wanted.id, wanted.fadeMs ? wanted : {});
        void inner.resume();
      }
      wasMuted = muted;
    },
    suspend: () => inner.suspend(),
    resume: async () => (isMuted() ? undefined : inner.resume()),
  };
  return gate;
};
