import { NAME_MAX } from "../../save/config-types";
import { t } from "../../strings";
import type { PassSetup } from "./usePassSetup";

const FIELDS = [
  { side: "white", index: 0, label: "passplay.name1" },
  { side: "black", index: 1, label: "passplay.name2" },
] as const;

/** Two text inputs: who plays White and who plays Black (they show beside the clocks). */
export function PlayerNames({ setup }: { readonly setup: PassSetup }) {
  return (
    <>
      <h2 class="ch-eyebrow">{t("passplay.players")}</h2>
      <div class="ch-names" data-pass-names="true">
        {FIELDS.map((field) => (
          <label key={field.side} class="ch-field">
            <span class="ch-field-label">{t(field.label)}</span>
            <input
              class="ch-field-input ch-name-input"
              type="text"
              data-name-field={field.side}
              aria-label={t(field.label)}
              maxLength={NAME_MAX}
              autocomplete="off"
              placeholder={t("passplay.namePlaceholder")}
              value={setup.rawNames[field.index]}
              onInput={(event) => setup.setRawName(field.index, event.currentTarget.value)}
              onBlur={setup.tidyNames}
            />
          </label>
        ))}
      </div>
    </>
  );
}
