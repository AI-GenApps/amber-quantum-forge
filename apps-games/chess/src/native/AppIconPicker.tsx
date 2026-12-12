import { Toggle } from "@web-games/kit";
import { t } from "../strings";
import { APP_ICON_IDS, type AppIconId } from "./appIcon";
import type { AppIconSettingsState } from "./useAppIconSettings";

const ICON_LABELS = {
  studio: "settings.appIcon.studio",
  royal: "settings.appIcon.royal",
  paper: "settings.appIcon.paper",
  original: "settings.appIcon.original",
  tournament: "settings.appIcon.tournament",
} as const satisfies Readonly<Record<AppIconId, string>>;

export function AppIconPicker({
  state,
  matchAppTheme,
}: {
  readonly state: AppIconSettingsState;
  readonly matchAppTheme: boolean;
}) {
  if (!state.available) return null;
  const disabled = state.busy || state.loading || state.supported === false;
  return (
    <section class="ch-group" aria-label={t("settings.appIcon")}>
      <h2 class="ch-subtitle">{t("settings.appIcon")}</h2>
      <p class="ch-muted">{t("settings.appIconCopy")}</p>
      <Toggle
        label={t("settings.matchAppTheme")}
        checked={matchAppTheme}
        disabled={disabled}
        onChange={(value) => void state.setMatchAppTheme(value)}
      />
      <fieldset
        class="ch-app-icon-picker"
        aria-busy={state.busy || state.loading}
        data-picker="app-icon"
      >
        <legend class="ch-visually-hidden">{t("settings.appIcon")}</legend>
        {APP_ICON_IDS.map((icon) => (
          <label
            key={icon}
            class="ch-choice ch-app-icon-choice"
            data-app-icon={icon}
            data-selected={state.currentIcon === icon}
          >
            <input
              class="ch-app-icon-radio"
              type="radio"
              name="chess-app-icon"
              value={icon}
              checked={state.currentIcon === icon}
              disabled={disabled}
              onChange={() => void state.pickIcon(icon)}
            />
            <img
              class="ch-app-icon-preview"
              src={`/app-icons/${icon}.png`}
              alt=""
              aria-hidden="true"
              loading="lazy"
            />
            <span>{t(ICON_LABELS[icon])}</span>
          </label>
        ))}
      </fieldset>
      {state.error === null ? null : (
        <p class="ch-app-icon-error" role="alert" aria-live="polite">
          {state.error}
        </p>
      )}
    </section>
  );
}
