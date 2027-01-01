import { Screen, Toggle } from "@web-games/kit";
import { fill, type Language, language, pickLanguage, setLanguage } from "../i18n";
import { shownName } from "../online/messages/seats";
import { serviceOrigin } from "../online/origin";
import { loadProfile } from "../online/room";
import type { Routes } from "./routes";
import "./settings.css";
import { Mode } from "../online/Mode";
import { settingsText as text } from "./messages/settings";
import { useServices } from "./services";
import { type AppSettings, FPS_CAPS, type FpsCap, LANGUAGES } from "./settings";
import { useStore } from "./store";

type Page = Routes["preference"]["page"];
const nameOf = (code: Language) => LANGUAGES.find(([id]) => id === code)?.[1] ?? code;
export function SettingsScreen({ page }: { page?: Page }) {
  const services = useServices();
  const Appearance = services.Appearance;
  const settings = useStore(services.settings);
  const set = (patch: Partial<typeof settings>): void =>
    void services.settings.update((current) => ({ ...current, ...patch }));
  // The text changes first, so the re-render that follows the saved choice shows the new language.
  const choose = async (code: AppSettings["language"]) => {
    await setLanguage(pickLanguage(code));
    set({ language: code });
  };
  const current = settings.language
    ? nameOf(settings.language)
    : fill(text.automaticNow, { language: nameOf(language) });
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
            <bdi>{shownName(player.name)}</bdi>
            <small>{text.profile}</small>
          </span>
        </>
      ) : (
        <span>{text[target]}</span>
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
          <span class="sr-only">{text.back}</span>
        </button>
        <h1 class="settings__title">{page ? text[page] : text.title}</h1>
      </header>
      {page === "appearance" && Appearance && <Appearance />}
      {page === "profile" && services.ProfileSettings && <services.ProfileSettings />}
      {!page && (
        <div class="settings-menu">
          {player && <div class="settings__list">{row("profile")}</div>}
          <div class="settings__list">
            {Appearance &&
              row("appearance", settings.theme[0]?.toUpperCase() + settings.theme.slice(1))}
            {row("language", current)}
            {row("performance", fill(text.fps, { n: settings.fpsCap }))}
          </div>
          <div class="settings__list">
            <Toggle
              label={text.sound}
              checked={settings.sound}
              onChange={(sound) => set({ sound })}
            />
            <Toggle
              label={text.haptics}
              checked={settings.haptics}
              onChange={(haptics) => set({ haptics })}
            />
            <Toggle
              label={text.motion}
              checked={settings.reducedMotion}
              onChange={(reducedMotion) => set({ reducedMotion })}
            />
          </div>
          <div class="settings__list">{row("help")}</div>
          {services.SettingsExtras && <services.SettingsExtras />}
          {import.meta.env.VITE_DUO_GAMES && (
            <div class="settings-mode">
              <strong>{text.mode}</strong>
              <Mode />
            </div>
          )}
        </div>
      )}
      {page === "language" && (
        <section aria-label={text.language}>
          <div class="settings__list">
            {([undefined, ...LANGUAGES.map(([code]) => code)] as const).map((code) => (
              <button
                key={code ?? "auto"}
                type="button"
                class="settings-row"
                data-testid={`language-${code ?? "auto"}`}
                aria-pressed={settings.language === code}
                lang={code}
                onClick={() => void choose(code)}
              >
                <span>{code ? nameOf(code) : text.automatic}</span>
                {settings.language === code && <span aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
          <p class="pregame__note">{text.languageNote}</p>
        </section>
      )}
      {page === "performance" && (
        <section aria-label={text.rate}>
          <h2 class="pregame__heading">{text.rateCap}</h2>
          <fieldset class="segmented">
            <legend class="sr-only">{text.rateCap}</legend>
            {FPS_CAPS.map((fps: FpsCap) => (
              <button
                key={fps}
                type="button"
                class="segmented__option"
                data-testid={`fps-${fps}`}
                aria-pressed={settings.fpsCap === fps}
                onClick={() => set({ fpsCap: fps })}
              >
                {fill(text.fps, { n: fps })}
              </button>
            ))}
          </fieldset>
          <p class="pregame__note">{text.rateNote}</p>
        </section>
      )}
      {page === "help" && (
        <>
          {import.meta.env.VITE_DUO_GAMES && (
            <>
              <a class="settings-row settings__list" href={serviceOrigin + "/privacy/"}>
                {text.privacy}
              </a>
              <a class="settings-row settings__list" href={serviceOrigin + "/support/"}>
                {text.support}
              </a>
            </>
          )}
          <p class="settings__offline">
            {import.meta.env.VITE_DUO_GAMES ? text.online : text.offline}
          </p>
        </>
      )}
    </Screen>
  );
}
