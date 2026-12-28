import { Screen, Toggle } from "@web-games/kit";
import { useState } from "preact/hooks";
import { available, choose, permitted } from "../online/consent";
import { Mode } from "../online/Mode";
import { useServices } from "./services";
import { FPS_CAPS, type FpsCap } from "./settings";
import { useStore } from "./store";

/** Sound, haptics, reduced motion and the frame-rate cap. Every change is saved at once. */
export function SettingsScreen() {
  const [allowed, setAllowed] = useState(permitted);
  const [failed, setFailed] = useState(false);
  const services = useServices();
  const Appearance = services.Appearance;
  const settings = useStore(services.settings);
  const set = (patch: Partial<typeof settings>): void =>
    void services.settings.update((current) => ({ ...current, ...patch }));
  return (
    <Screen name="settings" class="settings">
      <button
        type="button"
        class="duo-button duo-button--quiet"
        data-testid="settings-back"
        onClick={() => services.router.pop()}
      >
        Back
      </button>
      <h1 class="settings__title">Settings</h1>
      {Appearance && <Appearance />}
      {services.SettingsExtras && <services.SettingsExtras />}
      <Mode />
      <div class="settings__list">
        <Toggle label="Sound" checked={settings.sound} onChange={(sound) => set({ sound })} />
        <Toggle
          label="Haptics"
          checked={settings.haptics}
          onChange={(haptics) => set({ haptics })}
        />
        <Toggle
          label="Reduced motion"
          checked={settings.reducedMotion}
          onChange={(reducedMotion) => set({ reducedMotion })}
        />
      </div>
      <section aria-label="Frame rate">
        <h2 class="pregame__heading">Frame rate cap</h2>
        <fieldset class="segmented">
          <legend class="sr-only">Frame rate cap</legend>
          {FPS_CAPS.map((fps: FpsCap) => (
            <button
              key={fps}
              type="button"
              class="segmented__option"
              data-testid={`fps-${fps}`}
              aria-pressed={settings.fpsCap === fps}
              onClick={() => set({ fpsCap: fps })}
            >
              {fps} fps
            </button>
          ))}
        </fieldset>
        <p class="pregame__note">
          30 fps saves battery. Game logic always runs at 60 steps a second.
        </p>
      </section>
      {available && (
        <section aria-label="Two-phone statistics">
          <Toggle
            label="Share two-phone statistics"
            checked={allowed}
            onChange={(next) => {
              setFailed(!choose(next));
              setAllowed(permitted());
            }}
          />
          <p class="pregame__note">
            Optional. Send game progress and connection quality directly to PostHog. Each attempt
            uses a new random identifier. PostHog can see your IP address. Invites and moves stay
            private. Turn this off anytime.
          </p>
          {failed && <p role="alert">Couldn’t save your choice. Check browser storage.</p>}
        </section>
      )}
      <p class="settings__offline">
        {import.meta.env.VITE_DUO_GAMES
          ? "Local games stay on this device. Playing on separate phones uses the internet."
          : "Everything stays on this device. The app makes no network calls."}
      </p>
    </Screen>
  );
}
