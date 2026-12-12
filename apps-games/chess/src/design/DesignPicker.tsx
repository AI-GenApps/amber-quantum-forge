import { ArtImage } from "../art/ArtImage";
import { Emblem } from "../art/fallbacks";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { t } from "../strings";
import { appThemeOf } from "../theme/appThemes";
import { StudioKnightArtwork } from "./StudioKnightArtwork";
import { APP_DESIGN_IDS, type AppDesign } from "./types";
import "./design-picker.css";

interface DesignPickerProps {
  readonly selected: AppDesign | null;
  readonly onPick: (design: AppDesign) => void;
  readonly mode?: "screen" | "settings";
}

const COPY = {
  classic: { title: "design.classic", detail: "design.classicDetail" },
  studio: { title: "design.studio", detail: "design.studioDetail" },
} as const;

function StudioPreview() {
  return (
    <span class="ch-design-preview ch-design-preview--studio" data-design-preview="studio">
      <span class="ch-design-studio-wordmark">
        <span class="ch-design-studio-index">64</span>
        <span>{GAME_TITLE}</span>
        <span class="ch-design-studio-slash">/</span>
        <span class="ch-design-studio-edition">{t("design.studio")}</span>
      </span>
      <span class="ch-design-studio-stage">
        <span class="ch-design-studio-copy">
          <span class="ch-design-studio-kicker">{t("studio.kicker")}</span>
          <span class="ch-design-studio-title">{t("studio.titleFirst")}</span>
          <span class="ch-design-studio-title">{t("studio.titleSecond")}</span>
          <span class="ch-design-studio-tagline">{t("studio.tagline")}</span>
        </span>
        <StudioKnightArtwork className="ch-design-studio-artwork" />
      </span>
      <span class="ch-design-studio-controls">
        <span>{t("home.play")}</span>
        <span>{t("home.online")}</span>
        <span>{t("home.puzzles")}</span>
      </span>
    </span>
  );
}

function ClassicPreview() {
  const theme = appThemeOf("shatranj");
  return (
    <span class="ch-design-preview ch-design-preview--classic" data-design-preview="classic">
      <span class="ch-design-classic-art">
        <ArtImage slot="key-art" class="ch-design-classic-key-art" fill />
      </span>
      <span class="ch-design-classic-heading">
        <span class="ch-design-classic-emblem">
          <Emblem class="ch-design-classic-emblem-art" />
        </span>
        <span class="ch-design-classic-brand">
          <span class="ch-design-classic-edition">{theme.name}</span>
          <span class="ch-design-classic-title">{GAME_TITLE}</span>
        </span>
      </span>
      <span class="ch-design-classic-tagline">{GAME_TAGLINE}</span>
      <span class="ch-design-classic-actions">
        <span>{t("home.play")}</span>
        <span>{t("home.online")}</span>
      </span>
    </span>
  );
}

function PreviewArt({ design }: { readonly design: AppDesign }) {
  return design === "studio" ? <StudioPreview /> : <ClassicPreview />;
}

export function DesignPicker({ selected, onPick, mode = "screen" }: DesignPickerProps) {
  return (
    <div
      class={`ch-design-options ch-design-options--${mode}`}
      role="radiogroup"
      aria-label={t("design.group")}
    >
      {APP_DESIGN_IDS.slice()
        .reverse()
        .map((design) => {
          const copy = COPY[design];
          return (
            <label
              key={design}
              class="ch-design-option"
              data-design-option={design}
              data-selected={selected === design}
            >
              <input
                class="ch-design-radio"
                type="radio"
                name="chess-layout"
                value={design}
                checked={selected === design}
                aria-label={t(copy.title)}
                onChange={() => onPick(design)}
              />
              <PreviewArt design={design} />
              <span class="ch-design-option-copy">
                <span class="ch-design-option-title">{t(copy.title)}</span>
                <span class="ch-design-option-detail">{t(copy.detail)}</span>
                <span class="ch-design-option-selected" aria-hidden="true">
                  {selected === design ? t("design.selected") : ""}
                </span>
              </span>
            </label>
          );
        })}
    </div>
  );
}
