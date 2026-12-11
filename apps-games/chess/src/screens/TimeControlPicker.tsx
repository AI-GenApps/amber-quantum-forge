// biome-ignore-all lint/a11y/useSemanticElements: buttons styled as radio choices
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: aria-checked belongs to the radio role
import {
  CUSTOM_INCREMENT,
  CUSTOM_MINUTES,
  customTimeControl,
  isPresetControl,
  MINUTE_MS,
  SECOND_MS,
  TIME_PRESETS,
  type TimeControl,
  timeControl,
  timeControlKey,
} from "@web-games/chess-core";
import { useState } from "preact/hooks";
import { t } from "../strings";

const GROUPS = [
  { id: "bullet", name: "time.bullet", presets: TIME_PRESETS.slice(0, 2) },
  { id: "blitz", name: "time.blitz", presets: TIME_PRESETS.slice(2, 4) },
  { id: "rapid", name: "time.rapid", presets: TIME_PRESETS.slice(4, 6) },
] as const;

export interface TimeControlPickerProps {
  readonly value: TimeControl | null;
  readonly onChange: (value: TimeControl | null) => void;
}

const minutesOf = (control: TimeControl | null): number =>
  control === null ? 10 : Math.round(control.baseMs / MINUTE_MS);
const incrementOf = (control: TimeControl | null): number =>
  control === null ? 0 : Math.round(control.incMs / SECOND_MS);

interface NumberFieldProps {
  readonly label: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly name: string;
  readonly onChange: (value: number) => void;
}

function NumberField({ label, value, min, max, name, onChange }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (raw: string): void => {
    const parsed = Number.parseInt(raw, 10);
    onChange(Number.isNaN(parsed) ? value : Math.min(max, Math.max(min, parsed)));
    setDraft(null);
  };
  return (
    <label class="ch-field">
      <span class="ch-field-label">{label}</span>
      <input
        class="ch-field-input"
        type="number"
        inputMode="numeric"
        data-time-field={name}
        min={min}
        max={max}
        value={draft ?? String(value)}
        onInput={(event) => setDraft(event.currentTarget.value)}
        onBlur={(event) => commit(event.currentTarget.value)}
        onChange={(event) => commit(event.currentTarget.value)}
      />
    </label>
  );
}

export function TimeControlPicker({ value, onChange }: TimeControlPickerProps) {
  const [customOpen, setCustomOpen] = useState(value !== null && !isPresetControl(value));
  const custom = customOpen && value !== null;
  const pick = (next: TimeControl | null): void => {
    setCustomOpen(false);
    onChange(next);
  };
  const choice = (
    selected: boolean,
    key: string,
    label: string,
    text: string,
    click: () => void,
  ) => (
    <button
      key={key}
      type="button"
      role="radio"
      class="ch-side ch-time-choice"
      data-time={key}
      aria-checked={selected}
      aria-label={label}
      onClick={click}
    >
      {text}
    </button>
  );
  return (
    <div class="ch-time" role="radiogroup" aria-label={t("setup.time")}>
      <div class="ch-time-groups">
        {GROUPS.map((group) => (
          <div key={group.id} class="ch-time-group">
            <span class="ch-time-name">{t(group.name)}</span>
            {group.presets.map((preset) =>
              choice(
                !custom && value !== null && timeControlKey(value) === timeControlKey(preset),
                timeControlKey(preset),
                t("time.presetLabel", {
                  minutes: preset.baseMs / MINUTE_MS,
                  increment: preset.incMs / SECOND_MS,
                }),
                timeControlKey(preset),
                () => pick(preset),
              ),
            )}
          </div>
        ))}
      </div>
      <div class="ch-time-extra">
        {choice(custom, "custom", t("time.customLabel"), t("time.custom"), () => {
          setCustomOpen(true);
          onChange(
            value === null
              ? timeControl(10, 0)
              : customTimeControl(minutesOf(value), incrementOf(value)),
          );
        })}
        {choice(value === null, "none", t("time.noneLabel"), t("time.none"), () => pick(null))}
      </div>
      {custom ? (
        <div class="ch-time-custom" data-time-custom="true">
          <NumberField
            label={t("time.minutes")}
            name="minutes"
            value={minutesOf(value)}
            min={CUSTOM_MINUTES.min}
            max={CUSTOM_MINUTES.max}
            onChange={(minutes) => onChange(customTimeControl(minutes, incrementOf(value)))}
          />
          <NumberField
            label={t("time.increment")}
            name="increment"
            value={incrementOf(value)}
            min={CUSTOM_INCREMENT.min}
            max={CUSTOM_INCREMENT.max}
            onChange={(seconds) => onChange(customTimeControl(minutesOf(value), seconds))}
          />
        </div>
      ) : null}
    </div>
  );
}
