import { Button } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { t } from "../../strings";
import { AppSheet } from "../../ui/AppSheet";
import { NICKNAME_MAX, validNickname } from "../service";

export interface NicknameSheetProps {
  readonly open: boolean;
  readonly initial: string;
  readonly onSave: (nickname: string) => Promise<void>;
  readonly onClose: () => void;
  /** Shown under the save button, e.g. the sign-in link of a fresh install. */
  readonly extra?: ComponentChildren;
}

export function NicknameSheet({ open, initial, onSave, onClose, extra }: NicknameSheetProps) {
  const [value, setValue] = useState(initial);
  const [problem, setProblem] = useState<"invalid" | "failed" | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async (): Promise<void> => {
    if (!validNickname(value)) {
      setProblem("invalid");
      return;
    }
    setSaving(true);
    try {
      await onSave(value);
      setProblem(null);
    } catch {
      setProblem("failed");
    } finally {
      setSaving(false);
    }
  };
  return (
    <AppSheet open={open} onClose={onClose} title={t("online.nickname.title")} variant="modal">
      <p class="ch-body">{t("online.nickname.body")}</p>
      <label class="ch-field">
        <span class="ch-field-label">{t("online.nickname.label")}</span>
        <input
          class="ch-field-input ch-text-input"
          type="text"
          data-nickname-input="true"
          maxLength={NICKNAME_MAX + 4}
          autoComplete="nickname"
          value={value}
          onInput={(event) => {
            setValue(event.currentTarget.value);
            setProblem(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") void save();
          }}
        />
      </label>
      {problem === null ? null : (
        <p class="ch-error" role="alert" data-nickname-error={problem}>
          {problem === "invalid" ? t("online.nickname.invalid") : t("online.nickname.failed")}
        </p>
      )}
      <div class="ch-actions">
        <Button variant="primary" disabled={saving} onClick={() => void save()}>
          {t("online.nickname.save")}
        </Button>
      </div>
      {extra}
    </AppSheet>
  );
}
