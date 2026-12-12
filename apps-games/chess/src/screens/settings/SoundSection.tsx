import { Toggle } from "@web-games/kit";
import { useApp } from "../../app/AppContext";
import { useSave } from "../../app/hooks";
import { t } from "../../strings";

type KitKey = "sound" | "music" | "haptics" | "reducedMotion" | "highContrast";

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

export function SoundSection() {
  const { services } = useApp();
  const { settings } = useSave();
  return (
    <section class="ch-group" aria-label={t("settings.feel")}>
      {KIT_ROWS.map(([key, label]) => (
        <Toggle
          key={key}
          label={t(label)}
          checked={settings[key]}
          onChange={(value) => void services.settings.set({ [key]: value })}
        />
      ))}
    </section>
  );
}
