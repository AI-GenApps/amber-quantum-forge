import type { MutableAudio } from "./types";

/**
 * Makes the portal's mute switch win over the player's own sound and music settings: the game keeps
 * calling `syncSettings` with what the player chose, and the portal's switch is applied on top. A
 * portal that is muted can never be un-muted from inside the game.
 */
export const attachSystemMute = (
  audio: MutableAudio,
  initiallyOn: boolean,
): { setEnabled(enabled: boolean): void; detach(): void } => {
  const original = audio.syncSettings.bind(audio);
  let systemOn = initiallyOn;
  let wanted = { sound: true, music: true };
  const apply = (): void =>
    original({ sound: wanted.sound && systemOn, music: wanted.music && systemOn });
  audio.syncSettings = (enabled) => {
    wanted = enabled;
    apply();
  };
  apply();
  return {
    setEnabled(enabled) {
      if (enabled === systemOn) return;
      systemOn = enabled;
      apply();
    },
    detach() {
      audio.syncSettings = original;
    },
  };
};
