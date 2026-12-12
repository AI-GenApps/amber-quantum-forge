// biome-ignore-all lint/a11y/useSemanticElements: buttons styled as radio choices
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: aria-checked belongs to the radio role
import { type Cosmetic, KING, makePiece, WHITE } from "@web-games/chess-core";
import { Button, Screen, Toggle } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { BOARD_THEMES, PIECE_SETS } from "../board/cosmetics";
import { PieceGlyph } from "../board/pieces/PieceGlyph";
import { BOARD_PALETTES, PIECE_PAINTS } from "../board/themes";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { DesignPicker } from "../design/DesignPicker";
import { ConfirmSheet } from "../game/GameSheets";
import { AppIconPicker } from "../native/AppIconPicker";
import { useAppIconSettings } from "../native/useAppIconSettings";
import type { SaveSettings } from "../save/types";
import { t } from "../strings";
import { APP_THEMES, type AppTheme } from "../theme/appThemes";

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

function Swatch({ kind, id }: { readonly kind: "board" | "pieces"; readonly id: string }) {
  if (kind === "board") {
    const palette = BOARD_PALETTES.find((entry) => entry.id === id);
    if (palette === undefined) return null;
    return (
      <span class="ch-swatch" data-swatch={id} aria-hidden="true">
        <svg viewBox="0 0 4 2" preserveAspectRatio="none" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((cell) => (
            <rect
              key={cell}
              x={cell % 4}
              y={Math.floor(cell / 4)}
              width={1}
              height={1}
              fill={(cell + Math.floor(cell / 4)) % 2 === 0 ? palette.light : palette.dark}
            />
          ))}
        </svg>
      </span>
    );
  }
  const paint = PIECE_PAINTS.find((entry) => entry.id === id);
  if (paint === undefined) return null;
  return (
    <span class="ch-swatch" data-swatch={id} aria-hidden="true">
      <svg
        viewBox="0 0 100 100"
        style={{ background: "var(--ch-swatch-bg, #8E8AB8)" }}
        aria-hidden="true"
      >
        <PieceGlyph piece={makePiece(WHITE, KING)} paint={paint} x={0} y={0} thick={false} />
      </svg>
    </span>
  );
}

function ThemePicker({
  selected,
  onPick,
  disabled = false,
}: {
  readonly selected: string;
  readonly onPick: (id: string) => void;
  readonly disabled?: boolean;
}) {
  return (
    <div class="ch-picker" role="radiogroup" aria-label={t("settings.appTheme")} data-picker="app">
      {APP_THEMES.map((theme) => (
        <button
          key={theme.id}
          type="button"
          role="radio"
          class="ch-choice"
          data-app-theme={theme.id}
          aria-checked={selected === theme.id}
          aria-label={theme.name}
          disabled={disabled}
          onClick={() => onPick(theme.id)}
        >
          <ThemeSwatch theme={theme} />
          <span>{theme.name}</span>
        </button>
      ))}
    </div>
  );
}

function ThemeSwatch({ theme }: { readonly theme: AppTheme }) {
  const { tokens } = theme;
  return (
    <span class="ch-swatch" data-theme-swatch={theme.id} aria-hidden="true">
      <svg viewBox="0 0 52 30" preserveAspectRatio="none" aria-hidden="true">
        <rect width="52" height="30" fill={tokens.colorBackground} />
        <rect x="4" y="5" width="30" height="8" rx="2" fill={tokens.colorSurface} />
        <rect
          x="4"
          y="17"
          width="20"
          height="8"
          rx="2"
          fill={tokens.colorText}
          fill-opacity="0.85"
        />
        <rect x="38" y="5" width="10" height="20" rx="2" fill={tokens.colorAccent} />
      </svg>
    </span>
  );
}

interface PickerProps {
  readonly label: string;
  readonly items: readonly Cosmetic[];
  readonly unlocked: readonly string[];
  readonly selected: string;
  readonly kind: "board" | "pieces";
  readonly onPick: (id: string) => void;
}

function Picker({ label, items, unlocked, selected, kind, onPick }: PickerProps) {
  return (
    <div class="ch-picker" role="radiogroup" aria-label={label} data-picker={kind}>
      {items.map((item) => {
        const open = unlocked.includes(item.id);
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            class="ch-choice"
            data-choice={item.id}
            data-locked={open ? "false" : "true"}
            aria-checked={selected === item.id}
            aria-disabled={!open}
            disabled={!open}
            aria-label={
              open ? item.name : t("settings.lockedChoice", { name: item.name, stars: item.stars })
            }
            onClick={() => onPick(item.id)}
          >
            <Swatch kind={kind} id={item.id} />
            <span>{item.name}</span>
            {open ? null : (
              <span class="ch-muted">{t("settings.starsNeeded", { count: item.stars })}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function SettingsScreen() {
  const { services, router } = useApp();
  const save = useSave();
  const appIconSettings = useAppIconSettings();
  const { settings } = save;
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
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
