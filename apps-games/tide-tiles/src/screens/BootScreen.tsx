import { GAME_TITLE } from "../brand";
import { t } from "../strings";

export function BootScreen() {
  return (
    <main class="tt-screen tt-boot" data-screen="boot">
      <h1 class="tt-brand">{GAME_TITLE}</h1>
      <p class="tt-muted" role="status">
        {t("screen.boot")}
      </p>
    </main>
  );
}
