import { Button } from "@web-games/kit";
import { t } from "../strings";
import { AppSheet } from "../ui/AppSheet";

export interface ConfirmSheetProps {
  readonly open: boolean;
  readonly title: string;
  readonly body: string;
  readonly confirmLabel: string;
  readonly danger?: boolean;
  /** Extra class on the dialog, e.g. to turn it toward the player across the table. */
  readonly class?: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ConfirmSheet(props: ConfirmSheetProps) {
  return (
    <AppSheet
      open={props.open}
      onClose={props.onCancel}
      title={props.title}
      variant="modal"
      {...(props.class === undefined ? {} : { class: props.class })}
    >
      <p class="ch-body">{props.body}</p>
      <div class="ch-actions">
        <Button variant="secondary" onClick={props.onCancel}>
          {t("common.cancel")}
        </Button>
        <Button variant={props.danger ? "danger" : "primary"} onClick={props.onConfirm}>
          {props.confirmLabel}
        </Button>
      </div>
    </AppSheet>
  );
}

export interface PauseSheetProps {
  readonly open: boolean;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onHowTo: () => void;
  readonly onSettings: () => void;
  readonly onQuit: () => void;
}

export function PauseSheet(props: PauseSheetProps) {
  return (
    <AppSheet open={props.open} onClose={props.onResume} title={t("pause.title")}>
      <div class="ch-stack">
        <Button variant="primary" onClick={props.onResume}>
          {t("pause.resume")}
        </Button>
        <Button variant="secondary" onClick={props.onRestart}>
          {t("pause.restart")}
        </Button>
        <Button variant="secondary" onClick={props.onHowTo}>
          {t("pause.howTo")}
        </Button>
        <Button variant="secondary" onClick={props.onSettings}>
          {t("pause.settings")}
        </Button>
        <Button variant="ghost" onClick={props.onQuit}>
          {t("pause.quit")}
        </Button>
      </div>
    </AppSheet>
  );
}
