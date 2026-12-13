import { Screen } from "@web-games/kit";
import { ArtImage } from "../art/ArtImage";
import { GAME_TITLE } from "../brand";
import { t } from "../strings";

export function BootScreen() {
  return (
    <Screen name="boot" class="hh-screen hh-center">
      <ArtImage slot="app-icon" class="hh-boot-icon" />
      <h1 class="hh-display">{GAME_TITLE}</h1>
      <p class="hh-muted" role="status">
        {t("boot.loading")}
      </p>
    </Screen>
  );
}
