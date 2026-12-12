import { Button } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../strings";
import { AppSheet } from "../../ui/AppSheet";
import { ApiError } from "../net/http";
import {
  editablePart,
  fullUsername,
  GUEST_NAME_MAX,
  GUEST_PREFIX,
  prefixedFor,
  USERNAME_MAX,
  validUsername,
} from "../username";
import type { AccountKind } from "../wire";

export interface UsernameSheetProps {
  readonly open: boolean;
  /** The current full username, or "" to start empty. */
  readonly initial: string;
  /** Guests see a fixed `guest_` in front and type the rest; everyone else types the whole name. */
  readonly kind: AccountKind | null;
  /** Receives the full username; throws when it could not be saved (an `ApiError` says why). */
  readonly onSave: (username: string) => Promise<void>;
  readonly onClose: () => void;
  /** Shown under the save button, e.g. the sign-in link of a fresh install. */
  readonly extra?: ComponentChildren;
}

type Problem = "invalid" | "reserved" | "taken" | "failed";

const problemOf = (error: unknown): Problem => {
  if (error instanceof ApiError) {
    if (error.code === "username_taken") return "taken";
    if (error.code === "invalid_username") return "invalid";
  }
  return "failed";
};

export function UsernameSheet({ open, initial, kind, onSave, onClose, extra }: UsernameSheetProps) {
  const guest = prefixedFor(kind);
  const [value, setValue] = useState(editablePart(initial, kind));
  const [problem, setProblem] = useState<Problem | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setValue(editablePart(initial, kind));
    setProblem(null);
  }, [open, initial, kind]);
  const save = async (): Promise<void> => {
    if (!validUsername(value, kind)) {
      setProblem(
        !guest && value.trim().toLowerCase().startsWith(GUEST_PREFIX) ? "reserved" : "invalid",
      );
      return;
    }
    setSaving(true);
    try {
      await onSave(fullUsername(value, kind));
      setProblem(null);
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setSaving(false);
    }
  };
  const message = (found: Problem): string => {
    switch (found) {
      case "invalid":
        return t(guest ? "online.username.invalidGuest" : "online.username.invalid");
      case "reserved":
        return t("online.username.reserved");
      case "taken":
        return t("online.username.taken");
      case "failed":
        return t("online.username.failed");
    }
  };
  return (
    <AppSheet open={open} onClose={onClose} title={t("online.username.title")} variant="modal">
      <p class="ch-body">{t(guest ? "online.username.bodyGuest" : "online.username.body")}</p>
      <label class="ch-field">
        <span class="ch-field-label">{t("online.username.label")}</span>
        <span class="ch-username-row">
          {guest ? (
            <span class="ch-username-prefix" data-username-prefix="true" aria-hidden="true">
              {GUEST_PREFIX}
            </span>
          ) : null}
          <input
            class="ch-field-input ch-text-input"
            type="text"
            data-nickname-input="true"
            maxLength={(guest ? GUEST_NAME_MAX : USERNAME_MAX) + 4}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellcheck={false}
            value={value}
            onInput={(event) => {
              setValue(event.currentTarget.value);
              setProblem(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") void save();
            }}
          />
        </span>
      </label>
      {problem === null ? null : (
        <p class="ch-error" role="alert" data-nickname-error={problem}>
          {message(problem)}
        </p>
      )}
      <div class="ch-actions">
        <Button variant="primary" disabled={saving} onClick={() => void save()}>
          {t("online.username.save")}
        </Button>
      </div>
      {extra}
    </AppSheet>
  );
}
