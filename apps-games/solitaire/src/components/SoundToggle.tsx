import { useEnv } from "../app/AppContext";
import { useDevicePrefs } from "../state/device";
import { Icon } from "./icons";

const MUTE_LABEL = "Mute sound";
const UNMUTE_LABEL = "Unmute sound";

/** One-tap master mute. It writes the device-only `muted` preference, the same one Settings shows. */
export function SoundToggle({ class: className = "" }: { class?: string }) {
  const env = useEnv();
  const { muted } = useDevicePrefs(env.device);
  const toggle = (): void => {
    const next = !env.device.get().muted;
    env.device.update({ muted: next });
    env.announcer.say(next ? "Sound muted" : "Sound on");
  };
  return (
    <button
      type="button"
      class={`icon-btn sound-toggle ${className}`.trim()}
      data-testid="sound-toggle"
      aria-label={muted ? UNMUTE_LABEL : MUTE_LABEL}
      aria-pressed={muted}
      onClick={toggle}
    >
      <Icon name={muted ? "soundOff" : "sound"} />
    </button>
  );
}
