import { Screen, Toggle } from "@web-games/kit";
import { serviceOrigin } from "../online/origin";
import { loadProfile } from "../online/room";
import type { Routes } from "./routes";
import "./settings.css";
import { Mode } from "../online/Mode";
import { useServices } from "./services";
import { FPS_CAPS, type FpsCap } from "./settings";
import { useStore } from "./store";

const titles = {
  profile: "Profile and passkey",
  appearance: "Appearance",
  performance: "Performance",
  help: "Privacy and help",
};
type Page = Routes["preference"]["page"];
export function SettingsScreen({ page }: { page?: Page }) {
  const services = useServices();
  const Appearance = services.Appearance;
  const settings = useStore(services.settings);
  const set = (patch: Partial<typeof settings>): void =>
    void services.settings.update((current) => ({ ...current, ...patch }));
  const player = services.ProfileSettings && !page ? loadProfile() : null;
  const row = (target: Page, detail?: string) => (
    <button
      type="button"
      class="settings-row"
      data-testid={"settings-" + target}
      onClick={() => services.router.push("preference", { page: target })}
    >
      {target === "profile" && player ? (
        <>
          <span class="settings-icon" aria-hidden="true">
            {player.avatar}
          </span>
          <span>
            <bdi>{player.name}</bdi>
            <small>{titles.profile}</small>
          </span>
        </>
      ) : (
        <span>{titles[target]}</span>
      )}
      {detail && <small>{detail}</small>}
      <span aria-hidden="true">›</span>
    </button>
  );
  return (
    <Screen name="settings" class="settings">
      <header class="settings-top">
        <button
          type="button"
          class="duo-button duo-button--quiet"
          data-testid="settings-back"
          onClick={() => services.router.pop()}
        >
          <span aria-hidden="true">‹</span>
          <span class="sr-only">Back</span>
        </button>
        <h1 class="settings__title">{page ? titles[page] : "Settings"}</h1>
      </header>
      {page === "appearance" && Appearance && <Appearance />}
      {page === "profile" && services.ProfileSettings && <services.ProfileSettings />}
      {!page && (
        <div class="settings-menu">
          {player && <div class="settings__list">{row("profile")}</div>}
          <div class="settings__list">
            {Appearance &&
              row("appearance", settings.theme[0]?.toUpperCase() + settings.theme.slice(1))}
            {row("performance", settings.fpsCap + " fps")}
          </div>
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
          <div class="settings__list">{row("help")}</div>
          {services.SettingsExtras && <services.SettingsExtras />}
          {import.meta.env.VITE_DUO_GAMES && (
            <div class="settings-mode">
              <strong>Play mode</strong>
              <Mode />
            </div>
          )}
        </div>
      )}
      {page === "performance" && (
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
      )}
      {page === "help" && (
        <>
          {import.meta.env.VITE_DUO_GAMES && (
            <>
              <a class="settings-row settings__list" href={serviceOrigin + "/privacy/"}>
                Game privacy
              </a>
              <a class="settings-row settings__list" href={serviceOrigin + "/support/"}>
                Help and support
              </a>
            </>
          )}
          <p class="settings__offline">
            {import.meta.env.VITE_DUO_GAMES
              ? "One-phone matches run locally. Online features require the internet."
              : "Everything stays on this device. The app makes no network calls."}
          </p>
        </>
      )}
    </Screen>
  );
}
