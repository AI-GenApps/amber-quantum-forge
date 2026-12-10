import type { Unlock } from "@web-games/chess-core";
import { Button } from "@web-games/kit";
import { t } from "../strings";
import { AppSheet } from "../ui/AppSheet";

export const unlockLine = (unlock: Unlock): string =>
  unlock.kind === "chapter"
    ? t("unlock.chapter", { name: unlock.name })
    : unlock.kind === "board"
      ? t("unlock.board", { name: unlock.name })
      : t("unlock.pieces", { name: unlock.name });

export function UnlockSheet(props: {
  readonly open: boolean;
  readonly unlocks: readonly Unlock[];
  readonly onClose: () => void;
}) {
  return (
    <AppSheet
      open={props.open}
      onClose={props.onClose}
      title={t("unlock.title")}
      variant="modal"
      class="ch-unlock"
    >
      <ul class="ch-list" data-unlock-list="true">
        {props.unlocks.map((unlock) => (
          <li key={`${unlock.kind}:${unlock.id}`} class="ch-unlock-line">
            {unlockLine(unlock)}
          </li>
        ))}
      </ul>
      <div class="ch-actions">
        <Button variant="primary" onClick={props.onClose}>
          {t("common.continue")}
        </Button>
      </div>
    </AppSheet>
  );
}
