// biome-ignore-all lint/a11y/useSemanticElements: buttons styled as radio choices
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: aria-checked belongs to the radio role
import { Button, Screen, Toggle } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { BOARD_THEMES, PIECE_SETS } from "../board/cosmetics";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { DesignPicker } from "../design/DesignPicker";
import { ConfirmSheet } from "../game/GameSheets";
import { AppIconPicker } from "../native/AppIconPicker";
import { useAppIconSettings } from "../native/useAppIconSettings";
import { AccountPanel } from "../online/screens/AccountPanel";
import type { SaveSettings } from "../save/types";
import { t } from "../strings";
import { Picker, ThemePicker } from "./SettingsPickers";

type KitKey = "sound" | "music" | "haptics" | "reducedMotion" | "highContrast";
type GameKey = "showLegalMoves" | "showCoordinates" | "flipBoard" | "confirmMoves" | "autoQueen";

const KIT_ROWS: ReadonlyArray<
  readonly [
    KitKey,
    (
      | "settings.sound"
      | "settings.music"
      | "settings.haptics"
      | "settings.reducedMotion"
      | "settings.highContrast"
    ),
  ]
> = [
  ["sound", "settings.sound"],
  ["music", "settings.music"],
  ["haptics", "settings.haptics"],
  ["reducedMotion", "settings.reducedMotion"],
  ["highContrast", "settings.highContrast"],
];

const GAME_ROWS: ReadonlyArray<
  readonly [
    GameKey,
    (
      | "settings.legalMoves"
      | "settings.coordinates"
      | "settings.flip"
      | "settings.confirmMoves"
      | "settings.autoQueen"
    ),
  ]
> = [
  ["showLegalMoves", "settings.legalMoves"],
  ["showCoordinates", "settings.coordinates"],
  ["flipBoard", "settings.flip"],
  ["confirmMoves", "settings.confirmMoves"],
  ["autoQueen", "settings.autoQueen"],
];

export function SettingsScreen() {
  const { services, router, online } = useApp();
  const save = useSave();
  const appIconSettings = useAppIconSettings();
  const { settings } = save;
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    void online.account.hydrate();
  }, [online]);
  const setKit = (key: KitKey, value: boolean): void =>
    void services.settings.set({ [key]: value });
  const setGame = (patch: Partial<SaveSettings>): void => services.state.patchSettings(patch);
  return (
    <Screen name="settings" class="ch-screen">
      <Backdrop slot="backdrop-studio" />
      <ScreenHeader title={t("settings.title")} />
      <section class="ch-group" aria-label={t("settings.feel")}>
        {KIT_ROWS.map(([key, label]) => (
          <Toggle
            key={key}
            label={t(label)}
            checked={settings[key]}
            onChange={(value) => setKit(key, value)}
          />
        ))}
      </section>
      <section class="ch-group" aria-label={t("design.group")}>
        <h2 class="ch-subtitle">{t("design.group")}</h2>
        <p class="ch-muted">{t("design.settingsCopy")}</p>
        <DesignPicker
          mode="settings"
          selected={settings.appDesign ?? "classic"}
          onPick={(id) => services.state.setAppDesign(id)}
        />
      </section>
      <AppIconPicker state={appIconSettings} matchAppTheme={settings.matchAppTheme} />
      <section class="ch-group" aria-label={t("settings.board")}>
        <h2 class="ch-subtitle">{t("settings.appTheme")}</h2>
        <ThemePicker
          selected={settings.appTheme}
          onPick={appIconSettings.pickTheme}
          disabled={appIconSettings.available && (appIconSettings.busy || appIconSettings.loading)}
        />
        <h2 class="ch-subtitle">{t("settings.boardTheme")}</h2>
        <Picker
          label={t("settings.boardTheme")}
          items={BOARD_THEMES}
          unlocked={save.unlocked.boards}
          selected={settings.boardTheme}
          kind="board"
          onPick={(id) => setGame({ boardTheme: id })}
        />
        <h2 class="ch-subtitle">{t("settings.pieceSet")}</h2>
        <Picker
          label={t("settings.pieceSet")}
          items={PIECE_SETS}
          unlocked={save.unlocked.pieces}
          selected={settings.pieceSet}
          kind="pieces"
          onPick={(id) => setGame({ pieceSet: id })}
        />
        {GAME_ROWS.map(([key, label]) => (
          <Toggle
            key={key}
            label={t(label)}
            checked={settings[key]}
            onChange={(value) => setGame({ [key]: value })}
          />
        ))}
      </section>
      {online.configured ? (
        <section class="ch-group" aria-label={t("account.group")}>
          <h2 class="ch-subtitle">{t("account.group")}</h2>
          <AccountPanel variant="settings" />
        </section>
      ) : null}
      <section class="ch-group" aria-label={t("settings.more")}>
        <Button variant="secondary" fullWidth onClick={() => router.push("onboarding")}>
          {t("settings.replayIntro")}
        </Button>
        <Button variant="secondary" fullWidth onClick={() => router.push("about")}>
          {t("home.about")}
        </Button>
        <Button variant="danger" fullWidth onClick={() => setConfirmStep(1)}>
          {t("settings.reset")}
        </Button>
      </section>
      <ConfirmSheet
        open={confirmStep === 1}
        title={t("reset.title")}
        body={t("reset.body")}
        confirmLabel={t("reset.next")}
        danger
        onConfirm={() => setConfirmStep(2)}
        onCancel={() => setConfirmStep(0)}
      />
      <ConfirmSheet
        open={confirmStep === 2}
        title={t("reset.finalTitle")}
        body={t("reset.finalBody")}
        confirmLabel={t("reset.confirm")}
        danger
        onConfirm={() => {
          setConfirmStep(0);
          void services.reset().then(() => router.reset("designPicker"));
        }}
        onCancel={() => setConfirmStep(0)}
      />
    </Screen>
  );
}
