// biome-ignore-all lint/a11y/useSemanticElements: buttons styled as radio choices
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: aria-checked belongs to the radio role
import { type Cosmetic, KING, makePiece, WHITE } from "@web-games/chess-core";
import { PieceGlyph } from "../../board/pieces/PieceGlyph";
import { BOARD_PALETTES, PIECE_PAINTS } from "../../board/themes";
import { t } from "../../strings";
import { APP_THEMES, type AppTheme } from "../../theme/appThemes";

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

export function ThemePicker({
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

export function Picker({ label, items, unlocked, selected, kind, onPick }: PickerProps) {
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
