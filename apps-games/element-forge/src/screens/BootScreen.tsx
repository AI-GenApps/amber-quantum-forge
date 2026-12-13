import { Screen } from "@web-games/kit";
import { t } from "../strings";

export function BootScreen() {
  return (
    <Screen name="boot">
      <div class="ef-col" role="status">
        <h1 class="ef-title">{t("app.title")}</h1>
        <p class="ef-tagline">{t("boot.loading")}</p>
      </div>
    </Screen>
  );
}
