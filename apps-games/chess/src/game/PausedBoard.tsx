import { Button } from "@web-games/kit";
import { t } from "../strings";

export function PausedBoard({ onResume }: { readonly onResume: () => void }) {
  return (
    <div class="ch-board-frame ch-board-paused" data-board-hidden="true">
      <div class="ch-board-paused-card">
        <h2 class="ch-subtitle">{t("paused.title")}</h2>
        <p class="ch-muted">{t("paused.body")}</p>
        <Button variant="primary" size="large" onClick={onResume} data-resume="true">
          {t("paused.resume")}
        </Button>
      </div>
    </div>
  );
}
